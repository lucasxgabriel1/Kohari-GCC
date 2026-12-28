import React, { useMemo, useState } from 'react';
import { Scale, UserRound, Trophy, Equal, Plus, Trash2 } from 'lucide-react';
import { formatNumberBR } from '../utils/runeMath';
import { GC_CHARACTERS } from '../data/gcCharacters';
import { loadCharacterRecords } from '../utils/statusStore';

export type BaseKey = 'ataque' | 'ataqueEspecial' | 'danoCritico' | 'danoCostas';
export type BaseStats = Partial<Record<BaseKey, number>>;

export const BASE_FIELDS: { key: BaseKey; label: string; pct: boolean }[] = [
  { key: 'ataque', label: 'Ataque', pct: false },
  { key: 'ataqueEspecial', label: 'Ataque Especial', pct: false },
  { key: 'danoCritico', label: 'Dano Crítico', pct: true },
  { key: 'danoCostas', label: 'Dano pelas Costas', pct: true },
];

const BASE_KEY = 'kohari-base-status-v1';

export const loadBase = (): BaseStats => {
  try {
    const raw = localStorage.getItem(BASE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const saveBase = (base: BaseStats) => {
  try {
    localStorage.setItem(BASE_KEY, JSON.stringify(base));
  } catch {
    /* sem armazenamento: fica só na página */
  }
};

const parseNum = (s: string) => {
  const t = s.replace('%', '').replace('+', '').trim();
  if (!t) return NaN;
  if (t.includes(',')) return Number(t.replace(/\./g, '').replace(',', '.'));
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ''));
  return Number(t);
};

const fmt = (v: number, pct: boolean) => (pct ? `${formatNumberBR(v, 2)}%` : formatNumberBR(v, 0));

// ---------------------------------------------------------------------------
// Base de status (topo da aba)
// ---------------------------------------------------------------------------

export const BaseStatsPanel: React.FC<{ base: BaseStats; onChange: (b: BaseStats) => void }> = ({ base, onChange }) => {
  // personagens com status registrado na aba Status
  const fromStatus = useMemo(() => {
    const recs = loadCharacterRecords();
    return GC_CHARACTERS.filter((c) => Object.keys(recs[c.id]?.status?.values ?? {}).length > 0).map((c) => ({
      id: c.id,
      name: c.name,
      values: recs[c.id]!.status!.values,
    }));
  }, []);

  const pull = (id: string) => {
    const c = fromStatus.find((x) => x.id === id);
    if (!c) return;
    const next: BaseStats = { ...base };
    for (const f of BASE_FIELDS) {
      const v = c.values[f.key];
      if (v !== undefined) next[f.key] = v;
    }
    onChange(next);
  };

  return (
    <section className="rounded-2xl frame-gold bg-stone-900/80 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-stone-100 flex items-center gap-2">
            <UserRound className="w-4 h-4 text-amber-300" />
            Base de status
          </h3>
          <p className="text-xs text-stone-400 mt-1">
            Seus status atuais. As contas da aba são feitas em cima deles. Ataque e Ataque Especial entram somados (1 para 1).
          </p>
        </div>
        {fromStatus.length > 0 && (
          <label className="flex items-center gap-2 text-xs text-stone-400">
            Puxar do personagem
            <select
              defaultValue=""
              onChange={(e) => {
                pull(e.target.value);
                e.target.value = '';
              }}
              className="bg-stone-950 border border-stone-700 focus:border-amber-400 rounded-lg px-2 py-2 text-sm text-stone-100 focus:outline-none"
            >
              <option value="" disabled>
                Escolher…
              </option>
              {fromStatus.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {BASE_FIELDS.map((f) => {
          const v = base[f.key];
          return (
            <label key={f.key} className="rounded-xl bg-stone-950/60 border border-stone-800 px-3 py-2.5 space-y-1">
              <span className="block text-xs text-stone-400">{f.label}</span>
              <span className="flex items-center gap-1">
                <input
                  key={`${f.key}-${v ?? 'vazio'}`}
                  defaultValue={v === undefined ? '' : fmt(v, f.pct).replace('%', '')}
                  onBlur={(e) => {
                    const n = parseNum(e.target.value);
                    const next = { ...base };
                    if (Number.isFinite(n) && n > 0) next[f.key] = n;
                    else delete next[f.key];
                    if (next[f.key] !== base[f.key]) onChange(next);
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                  inputMode="decimal"
                  placeholder="—"
                  aria-label={f.label}
                  className="w-full min-w-0 bg-transparent border border-transparent hover:border-stone-700 focus:border-amber-400 rounded-md px-1.5 py-1 font-mono font-bold text-lg text-stone-50 focus:outline-none"
                />
                {f.pct && <span className="text-stone-400 font-mono">%</span>}
              </span>
            </label>
          );
        })}
      </div>
    </section>
  );
};

// ---------------------------------------------------------------------------
// Comparador (parte de baixo da aba)
// ---------------------------------------------------------------------------

export interface BackPoint {
  back: number;
  damage: number;
}

/** Reta dano = a + s × back pelos testes registrados (mínimos quadrados) */
function fitBack(points: BackPoint[]): { a: number; s: number } | null {
  if (points.length < 2) return null;
  const n = points.length;
  const mx = points.reduce((t, p) => t + p.back, 0) / n;
  const my = points.reduce((t, p) => t + p.damage, 0) / n;
  const sxx = points.reduce((t, p) => t + (p.back - mx) ** 2, 0);
  if (sxx === 0) return null;
  const s = points.reduce((t, p) => t + (p.back - mx) * (p.damage - my), 0) / sxx;
  const a = my - s * mx;
  return s > 0 ? { a, s } : null;
}

type CmpKey = BaseKey | 'comboRaiva';
type Option = { key: CmpKey; amount: string };

/** Cada combo de Raiva dá +5% de dano (1 combo = 5%, 2 combos = 10%) */
const RAIVA_POR_COMBO = 5;

const COMPARE_OPTIONS: { key: CmpKey; label: string; pct: boolean }[] = [
  ...BASE_FIELDS,
  { key: 'comboRaiva', label: 'Combo de Raiva', pct: false },
];

const combosLabel = (n: string) => `${n} ${n === '1' ? 'combo' : 'combos'} de raiva`;

/**
 * Quanto % o dano aumenta com +amount no status, a partir da base.
 * Ataque, Ataque Especial e Dano Crítico: proporcional à base (amount ÷ base).
 * Dano pelas Costas: pela reta dos seus testes (cada ponto soma a mesma quantidade de dano,
 * que pesa menos quanto maior o dano atual); sem testes, proporcional à base.
 */
const isAttack = (key: BaseKey) => key === 'ataque' || key === 'ataqueEspecial';

/**
 * Valor da base usado na conta de cada status.
 * Ataque e Ataque Especial entram somados (1 para 1), como na calculadora do Aresius:
 * +750 de Ataque Especial com 47.000 + 36.250 = 83.250 dá 750 ÷ 83.250 = 0,90% de dano.
 */
function baseValueFor(key: BaseKey, base: BaseStats): { value?: number; missing?: string } {
  if (isAttack(key)) {
    if (base.ataque === undefined || base.ataqueEspecial === undefined)
      return { missing: 'Preencha Ataque e Ataque Especial na base de status.' };
    return { value: base.ataque + base.ataqueEspecial };
  }
  const label = BASE_FIELDS.find((f) => f.key === key)!.label;
  const value = base[key];
  return value === undefined ? { missing: `Preencha ${label} na base de status.` } : { value };
}

function gainPercent(
  key: BaseKey,
  amount: number,
  base: BaseStats,
  fit: { a: number; s: number } | null
): { gain?: number; how: string; missing?: string } {
  const { value: b, missing } = baseValueFor(key, base);
  if (b === undefined) return { missing, how: '' };
  if (key === 'danoCostas' && fit) {
    const now = fit.a + fit.s * b;
    if (now <= 0) return { missing: 'Os testes registrados não servem para essa base.', how: '' };
    return {
      gain: ((fit.s * amount) / now) * 100,
      how: `pelos seus testes: cada 1% de costas soma ${formatNumberBR((fit.s / now) * 100, 3, 3)}% de dano a partir de ${formatNumberBR(b, 2)}%`,
    };
  }
  return {
    gain: (amount / b) * 100,
    how:
      key === 'danoCostas'
        ? `proporcional à base (${formatNumberBR(b, 2)}%). Registre testes acima para usar os valores medidos`
        : isAttack(key)
        ? `em cima de Ataque + Ataque Especial da base (${fmt(b, false)})`
        : `proporcional à base de ${fmt(b, BASE_FIELDS.find((f) => f.key === key)!.pct)}`,
  };
}

const OptionCard: React.FC<{
  title: string;
  opt: Option;
  onChange: (o: Option) => void;
  result: { gain?: number; how: string; missing?: string };
  winner: boolean;
  maxGain: number;
}> = ({ title, opt, onChange, result, winner, maxGain }) => {
  const pct = COMPARE_OPTIONS.find((f) => f.key === opt.key)!.pct;
  const isCombo = opt.key === 'comboRaiva';
  return (
    <div
      className={`rounded-xl border p-4 space-y-3 ${
        winner ? 'border-amber-400/70 bg-amber-400/5' : 'border-stone-800 bg-stone-950/60'
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-stone-400">{title}</span>
        {winner && (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
            <Trophy className="w-3.5 h-3.5" />
            Mais dano
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-stone-400 font-mono text-lg">+</span>
        {isCombo ? (
          <select
            value={opt.amount}
            onChange={(e) => onChange({ ...opt, amount: e.target.value })}
            aria-label={`${title}: quantidade de combos`}
            className="w-28 bg-stone-950 border border-stone-700 focus:border-amber-400 rounded-lg px-2 py-2 text-base font-mono font-bold text-stone-50 focus:outline-none"
          >
            <option value="1">1</option>
            <option value="2">2</option>
          </select>
        ) : (
          <input
            value={opt.amount}
            onChange={(e) => onChange({ ...opt, amount: e.target.value })}
            inputMode="decimal"
            aria-label={`${title}: quantidade`}
            className="w-28 bg-stone-950 border border-stone-700 focus:border-amber-400 rounded-lg px-3 py-2 text-base font-mono font-bold text-stone-50 focus:outline-none"
          />
        )}
        {pct && <span className="text-stone-400 font-mono">%</span>}
        <select
          value={opt.key}
          onChange={(e) => {
            const key = e.target.value as CmpKey;
            // combo de Raiva só aceita 1 ou 2
            const amount = key === 'comboRaiva' && opt.amount !== '1' && opt.amount !== '2' ? '1' : opt.amount;
            onChange({ key, amount });
          }}
          aria-label={`${title}: status`}
          className="flex-1 min-w-36 bg-stone-950 border border-stone-700 focus:border-amber-400 rounded-lg px-2 py-2 text-sm text-stone-100 focus:outline-none"
        >
          {COMPARE_OPTIONS.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </select>
      </div>
      {result.missing ? (
        <p className="text-xs text-sky-300">{result.missing}</p>
      ) : result.gain !== undefined ? (
        <div className="space-y-1.5">
          <p className="font-mono font-bold text-2xl text-amber-200">+{formatNumberBR(result.gain, 2, 2)}% de dano</p>
          <div className="h-2 rounded-full bg-stone-800 overflow-hidden">
            <div
              className={`h-full rounded-full ${winner ? 'bg-amber-400' : 'bg-stone-500'}`}
              style={{ width: `${Math.max(2, (result.gain / maxGain) * 100)}%` }}
            />
          </div>
          <p className="text-[11px] text-stone-500">Calculado {result.how}.</p>
        </div>
      ) : (
        <p className="text-xs text-stone-500">Digite uma quantidade.</p>
      )}
    </div>
  );
};

export const DamageComparator: React.FC<{ base: BaseStats; tests: BackPoint[] }> = ({ base, tests }) => {
  const [a, setA] = useState<Option>({ key: 'ataque', amount: '1000' });
  const [b, setB] = useState<Option>({ key: 'danoCostas', amount: '10' });
  const fit = useMemo(() => fitBack(tests), [tests]);

  const amountA = parseNum(a.amount);
  const amountB = parseNum(b.amount);
  const gainFor = (o: Option, amount: number) =>
    !Number.isFinite(amount) || amount <= 0
      ? { how: '' }
      : o.key === 'comboRaiva'
      ? { gain: RAIVA_POR_COMBO * amount, how: `com +${RAIVA_POR_COMBO}% de dano por combo de Raiva` }
      : gainPercent(o.key, amount, base, fit);
  const ra = gainFor(a, amountA);
  const rb = gainFor(b, amountB);
  const both = ra.gain !== undefined && rb.gain !== undefined;
  const maxGain = Math.max(0.0001, ra.gain ?? 0, rb.gain ?? 0);
  const tie = both && Math.abs(ra.gain! - rb.gain!) < 0.005;
  const aWins = both && !tie && ra.gain! > rb.gain!;
  const bWins = both && !tie && rb.gain! > ra.gain!;

  const label = (o: Option) => {
    if (o.key === 'comboRaiva') return `+${combosLabel(o.amount)}`;
    const f = BASE_FIELDS.find((x) => x.key === o.key)!;
    return `+${o.amount}${f.pct ? '%' : ''} de ${f.label}`;
  };

  // "2800 de ataque" / "12,5% de dano pelas costas"
  const shortLabel = (o: Option) => {
    if (o.key === 'comboRaiva') return combosLabel(o.amount);
    const f = BASE_FIELDS.find((x) => x.key === o.key)!;
    return `${o.amount}${f.pct ? '%' : ''} de ${f.label.toLowerCase()}`;
  };

  return (
    <section className="rounded-2xl frame-gold bg-stone-900/80 p-4 sm:p-5 space-y-4">
      <div>
        <h3 className="font-bold text-stone-100 flex items-center gap-2">
          <Scale className="w-4 h-4 text-amber-300" />
          O que dá mais dano?
        </h3>
        <p className="text-xs text-stone-400 mt-1">
          Compare dois aumentos de status. O ganho é calculado em cima da sua base de status: quanto mais você já tem de
          um status, menos cada ponto a mais pesa.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        <OptionCard title="Opção 1" opt={a} onChange={setA} result={ra} winner={aWins} maxGain={maxGain} />
        <OptionCard title="Opção 2" opt={b} onChange={setB} result={rb} winner={bWins} maxGain={maxGain} />
      </div>

      {both && (
        <p className="rounded-xl bg-stone-950/70 border border-stone-800 px-4 py-3 text-base text-stone-200">
          {tie ? (
            <>
              <strong className="text-amber-200">Empate:</strong> {label(a)} e {label(b)} dão praticamente o mesmo dano.
            </>
          ) : (
            <>
              <strong className="text-amber-200">{shortLabel(aWins ? a : b)}</strong>{' '}
              {(aWins ? a : b).key === 'comboRaiva' && (aWins ? a : b).amount === '2' ? 'causam' : 'causa'}{' '}
              <strong className="font-mono text-amber-200">
                {formatNumberBR(
                  ((1 + Math.max(ra.gain!, rb.gain!) / 100) / (1 + Math.min(ra.gain!, rb.gain!) / 100) - 1) * 100,
                  2,
                  2
                )}
                % a mais de dano
              </strong>
            </>
          )}
        </p>
      )}
    </section>
  );
};

// ---------------------------------------------------------------------------
// Equivalências calculadas a partir da base
// ---------------------------------------------------------------------------

/** Quanto do status dá exatamente `gain`% de dano, a partir da base (inverso de gainPercent) */
function amountForGain(key: BaseKey, gain: number, base: BaseStats, fit: { a: number; s: number } | null): number | undefined {
  const b = baseValueFor(key, base).value;
  if (b === undefined) return undefined;
  if (key === 'danoCostas' && fit) {
    const now = fit.a + fit.s * b;
    if (now <= 0) return undefined;
    return ((gain / 100) * now) / fit.s;
  }
  return (gain / 100) * b;
}

type EqKey = BaseKey | 'dano';
interface EqRow {
  id: string;
  key: EqKey;
  amount: number;
}

const EQ_KEY = 'kohari-equivalencias-v2';
const EQ_DEFAULTS: EqRow[] = [
  { id: 'e1', key: 'danoCritico', amount: 10 },
  { id: 'e2', key: 'danoCostas', amount: 10 },
  { id: 'e3', key: 'dano', amount: 5 },
];

const EQ_OPTIONS: { key: EqKey; label: string; pct: boolean }[] = [
  { key: 'dano', label: 'de dano', pct: true },
  ...BASE_FIELDS.map((f) => ({ key: f.key as EqKey, label: `de ${f.label}`, pct: f.pct })),
];

const loadEq = (): EqRow[] => {
  try {
    const raw = localStorage.getItem(EQ_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed : EQ_DEFAULTS;
  } catch {
    return EQ_DEFAULTS;
  }
};

const fmtAmount = (v: number, pct: boolean) => (pct ? `${formatNumberBR(v, 2)}%` : formatNumberBR(Math.round(v), 0));

export const EquivalencePanel: React.FC<{ base: BaseStats; tests: BackPoint[] }> = ({ base, tests }) => {
  const [rows, setRows] = useState<EqRow[]>(loadEq);
  const fit = useMemo(() => fitBack(tests), [tests]);

  const update = (next: EqRow[]) => {
    setRows(next);
    try {
      localStorage.setItem(EQ_KEY, JSON.stringify(next));
    } catch {
      /* sem armazenamento */
    }
  };

  const baseEmpty = BASE_FIELDS.every((f) => base[f.key] === undefined);

  return (
    <section className="rounded-2xl bg-stone-900/70 border border-stone-800 p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-bold text-stone-100 flex items-center gap-2">
            <Equal className="w-4 h-4 text-amber-300" />
            Equivalências
          </h3>
          <p className="text-xs text-stone-400 mt-1">Calculadas a partir da sua base de status: mudou a base, mudam os valores.</p>
        </div>
        <button
          type="button"
          onClick={() => update([...rows, { id: `e-${Date.now().toString(36)}`, key: 'ataque', amount: 1000 }])}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 text-stone-950 font-bold text-sm px-3 py-2 hover:bg-amber-300 cursor-pointer min-h-10"
        >
          <Plus className="w-4 h-4" />
          Adicionar
        </button>
      </div>

      {baseEmpty && <p className="text-sm text-sky-300">Preencha a base de status acima para ver as equivalências.</p>}

      <ul className="space-y-2">
        {rows.map((r) => {
          const opt = EQ_OPTIONS.find((o) => o.key === r.key)!;
          // ganho de dano desta linha
          const gain = r.key === 'dano' ? r.amount : gainPercent(r.key, r.amount, base, fit).gain;
          const targets = BASE_FIELDS.filter((f) => f.key !== r.key);
          return (
            <li key={r.id} className="rounded-xl bg-stone-950/60 border border-stone-800 p-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  key={`${r.id}-${r.amount}`}
                  defaultValue={formatNumberBR(r.amount, 2)}
                  onBlur={(e) => {
                    const n = parseNum(e.target.value);
                    if (Number.isFinite(n) && n > 0 && n !== r.amount)
                      update(rows.map((x) => (x.id === r.id ? { ...x, amount: n } : x)));
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                  inputMode="decimal"
                  aria-label="Quantidade"
                  className="w-24 bg-stone-950 border border-stone-700 focus:border-amber-400 rounded-lg px-2.5 py-1.5 text-base font-mono font-bold text-stone-50 focus:outline-none"
                />
                {opt.pct && <span className="text-stone-400 font-mono -ml-1">%</span>}
                <select
                  value={r.key}
                  onChange={(e) => update(rows.map((x) => (x.id === r.id ? { ...x, key: e.target.value as EqKey } : x)))}
                  aria-label="Status"
                  className="bg-stone-950 border border-stone-700 focus:border-amber-400 rounded-lg px-2 py-1.5 text-sm font-semibold text-amber-100 focus:outline-none"
                >
                  {EQ_OPTIONS.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <span className="text-amber-300 font-bold">=</span>
                {r.key !== 'dano' && (
                  <span className="font-mono font-bold text-amber-200">
                    {gain === undefined ? '—' : `+${formatNumberBR(gain, 2, 2)}% de dano`}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => update(rows.filter((x) => x.id !== r.id))}
                  aria-label="Apagar equivalência"
                  className="ml-auto w-9 h-9 flex items-center justify-center rounded-lg text-stone-500 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {targets.map((t) => {
                  const amt = gain === undefined ? undefined : amountForGain(t.key, gain, base, fit);
                  return (
                    <span key={t.key} className="text-stone-400">
                      <strong className="font-mono text-stone-50">{amt === undefined ? '—' : fmtAmount(amt, t.pct)}</strong>{' '}
                      de {t.label}
                    </span>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
