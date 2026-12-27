import React, { useMemo, useState } from 'react';
import { Scale, UserRound, Trophy } from 'lucide-react';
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
            Seus status atuais. O comparador lá embaixo calcula tudo em cima deles.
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

type Option = { key: BaseKey; amount: string };

/**
 * Quanto % o dano aumenta com +amount no status, a partir da base.
 * Ataque, Ataque Especial e Dano Crítico: proporcional à base (amount ÷ base).
 * Dano pelas Costas: pela reta dos seus testes (cada ponto soma a mesma quantidade de dano,
 * que pesa menos quanto maior o dano atual); sem testes, proporcional à base.
 */
function gainPercent(
  key: BaseKey,
  amount: number,
  base: BaseStats,
  fit: { a: number; s: number } | null
): { gain?: number; how: string; missing?: string } {
  const b = base[key];
  const label = BASE_FIELDS.find((f) => f.key === key)!.label;
  if (b === undefined) return { missing: `Preencha ${label} na base de status.`, how: '' };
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
  const pct = BASE_FIELDS.find((f) => f.key === opt.key)!.pct;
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
        <input
          value={opt.amount}
          onChange={(e) => onChange({ ...opt, amount: e.target.value })}
          inputMode="decimal"
          aria-label={`${title}: quantidade`}
          className="w-28 bg-stone-950 border border-stone-700 focus:border-amber-400 rounded-lg px-3 py-2 text-base font-mono font-bold text-stone-50 focus:outline-none"
        />
        {pct && <span className="text-stone-400 font-mono">%</span>}
        <select
          value={opt.key}
          onChange={(e) => onChange({ ...opt, key: e.target.value as BaseKey })}
          aria-label={`${title}: status`}
          className="flex-1 min-w-36 bg-stone-950 border border-stone-700 focus:border-amber-400 rounded-lg px-2 py-2 text-sm text-stone-100 focus:outline-none"
        >
          {BASE_FIELDS.map((f) => (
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
  const ra = Number.isFinite(amountA) && amountA > 0 ? gainPercent(a.key, amountA, base, fit) : { how: '' };
  const rb = Number.isFinite(amountB) && amountB > 0 ? gainPercent(b.key, amountB, base, fit) : { how: '' };
  const both = ra.gain !== undefined && rb.gain !== undefined;
  const maxGain = Math.max(0.0001, ra.gain ?? 0, rb.gain ?? 0);
  const tie = both && Math.abs(ra.gain! - rb.gain!) < 0.005;
  const aWins = both && !tie && ra.gain! > rb.gain!;
  const bWins = both && !tie && rb.gain! > ra.gain!;

  const label = (o: Option) => {
    const f = BASE_FIELDS.find((x) => x.key === o.key)!;
    return `+${o.amount}${f.pct ? '%' : ''} de ${f.label}`;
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
        <p className="rounded-xl bg-stone-950/70 border border-stone-800 px-4 py-3 text-sm text-stone-200">
          {tie ? (
            <>
              <strong className="text-amber-200">Empate:</strong> {label(a)} e {label(b)} dão praticamente o mesmo dano.
            </>
          ) : (
            <>
              <strong className="text-amber-200">{label(aWins ? a : b)}</strong> dá mais dano:{' '}
              <span className="font-mono">+{formatNumberBR(Math.max(ra.gain!, rb.gain!), 2, 2)}%</span> contra{' '}
              <span className="font-mono">+{formatNumberBR(Math.min(ra.gain!, rb.gain!), 2, 2)}%</span>.
              <span className="block mt-1.5 text-base">
                Causa{' '}
                <strong className="font-mono text-amber-200">
                  {formatNumberBR(
                    ((1 + Math.max(ra.gain!, rb.gain!) / 100) / (1 + Math.min(ra.gain!, rb.gain!) / 100) - 1) * 100,
                    2,
                    2
                  )}
                  % a mais de dano
                </strong>{' '}
                que {label(aWins ? b : a)}.
              </span>
            </>
          )}
        </p>
      )}
    </section>
  );
};
