import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Equal, Calculator } from 'lucide-react';
import { formatNumberBR } from '../utils/runeMath';
import { BaseStatsPanel, DamageComparator, BaseStats, loadBase, saveBase } from './DamageComparator';

interface Equivalence {
  id: string;
  left: string;
  right: string;
  note?: string;
}

const KEY = 'kohari-anotacoes-v1';

const DEFAULTS: Equivalence[] = [
  { id: 'dc-atk', left: '10% de Dano Crítico', right: '750 de Ataque / Ataque Especial' },
  { id: 'back-dano', left: '10% de Dano pelas Costas', right: '4,55% de dano' },
];

const load = (): Equivalence[] => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
};

const save = (list: Equivalence[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
};

interface BackTest {
  id: string;
  back: number;
  damage: number;
}

const TESTS_KEY = 'kohari-testes-costas-v1';

// Começa com os ganhos que você mediu (70→80% = +5%, 80→90% = +4,7%), com o dano de 70% como referência 100
const DEFAULT_TESTS: BackTest[] = [
  { id: 't70', back: 70, damage: 100 },
  { id: 't80', back: 80, damage: 105 },
  { id: 't90', back: 90, damage: 109.94 },
];

const loadTests = (): BackTest[] => {
  try {
    const raw = localStorage.getItem(TESTS_KEY);
    if (!raw) return DEFAULT_TESTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_TESTS;
  } catch {
    return DEFAULT_TESTS;
  }
};

const parseNum = (s: string) => {
  const t = s.replace('%', '').trim();
  const n = t.includes(',') ? Number(t.replace(/\./g, '').replace(',', '.')) : Number(t);
  return Number.isFinite(n) ? n : NaN;
};

const EditableText: React.FC<{
  value: string;
  placeholder: string;
  onChange: (v: string) => void;
  className?: string;
  label: string;
}> = ({ value, placeholder, onChange, className = '', label }) => (
  <input
    defaultValue={value}
    key={value}
    placeholder={placeholder}
    aria-label={label}
    onBlur={(e) => e.target.value.trim() !== value && onChange(e.target.value.trim())}
    onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    className={`w-full min-w-0 bg-transparent border border-transparent hover:border-stone-700 focus:border-amber-400 rounded-md px-2 py-1.5 text-base sm:text-sm focus:outline-none ${className}`}
  />
);

export const NotesSection: React.FC = () => {
  const [base, setBase] = useState<BaseStats>(loadBase);
  const updateBase = (b: BaseStats) => {
    setBase(b);
    saveBase(b);
  };
  const [list, setList] = useState<Equivalence[]>(load);
  const [saved, setSaved] = useState(true);

  const update = (next: Equivalence[]) => {
    setList(next);
    setSaved(save(next));
  };

  const edit = (id: string, patch: Partial<Equivalence>) =>
    update(list.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  const add = () =>
    update([...list, { id: `n-${Date.now().toString(36)}`, left: '', right: '' }]);

  // Testes de Dano pelas Costas: só os valores que você mede
  const [tests, setTests] = useState<BackTest[]>(loadTests);
  const [backText, setBackText] = useState('');
  const [damageText, setDamageText] = useState('');

  const saveTests = (next: BackTest[]) => {
    const sorted = [...next].sort((x, y) => x.back - y.back);
    setTests(sorted);
    try {
      localStorage.setItem(TESTS_KEY, JSON.stringify(sorted));
    } catch {
      setSaved(false);
    }
  };

  const addTest = () => {
    const back = parseNum(backText);
    const damage = parseNum(damageText);
    if (!Number.isFinite(back) || !Number.isFinite(damage) || damage <= 0) return;
    saveTests([...tests.filter((t) => t.back !== back), { id: `t-${Date.now().toString(36)}`, back, damage }]);
    setBackText('');
    setDamageText('');
  };

  const rows = useMemo(
    () =>
      tests.map((t, i) => {
        const prev = tests[i - 1];
        if (!prev) return { t, gain: undefined as number | undefined, perPoint: undefined as number | undefined };
        const gain = (t.damage / prev.damage - 1) * 100;
        const diff = t.back - prev.back;
        return { t, gain, perPoint: diff > 0 ? gain / diff : undefined };
      }),
    [tests]
  );
  const maxGain = Math.max(0.0001, ...rows.map((r) => r.gain ?? 0));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-stone-50 leading-tight">Anotações</h2>
        <p className="text-sm text-stone-400 mt-0.5">
          Sua base de status, equivalências, testes de dano e o comparador do que rende mais dano.
        </p>
      </div>

      <BaseStatsPanel base={base} onChange={updateBase} />

      {/* Equivalências */}
      <section className="rounded-2xl bg-stone-900/70 border border-stone-800 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-stone-100 flex items-center gap-2">
            <Equal className="w-4 h-4 text-amber-300" />
            Equivalências
          </h3>
          <button
            type="button"
            onClick={add}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 text-stone-950 font-bold text-sm px-3 py-2 hover:bg-amber-300 cursor-pointer min-h-10"
          >
            <Plus className="w-4 h-4" />
            Adicionar
          </button>
        </div>

        {list.length === 0 ? (
          <p className="text-sm text-stone-400">Nenhuma anotação. Clique em "Adicionar" para registrar uma.</p>
        ) : (
          <ul className="space-y-2">
            {list.map((e) => (
              <li
                key={e.id}
                className="rounded-xl bg-stone-950/60 border border-stone-800 p-2 sm:p-3 grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1"
              >
                <EditableText
                  label="Status"
                  value={e.left}
                  placeholder="Ex: 10% de Dano Crítico"
                  onChange={(v) => edit(e.id, { left: v })}
                  className="font-semibold text-amber-100"
                />
                <span className="hidden sm:block text-amber-300 font-bold px-1" aria-hidden="true">
                  =
                </span>
                <span className="sm:hidden row-start-2 text-xs text-amber-300 font-bold pl-2" aria-hidden="true">
                  equivale a
                </span>
                <EditableText
                  label="Equivale a"
                  value={e.right}
                  placeholder="Ex: 750 de Ataque"
                  onChange={(v) => edit(e.id, { right: v })}
                  className="font-semibold text-stone-50 col-span-2 sm:col-span-1 row-start-3 sm:row-start-auto"
                />
                <button
                  type="button"
                  onClick={() => update(list.filter((x) => x.id !== e.id))}
                  aria-label="Apagar anotação"
                  className="row-start-1 col-start-2 sm:col-start-auto sm:row-start-auto w-10 h-10 flex items-center justify-center rounded-lg text-stone-500 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <div className="col-span-2 sm:col-span-4">
                  <EditableText
                    label="Observação"
                    value={e.note ?? ''}
                    placeholder="Observação (opcional)"
                    onChange={(v) => edit(e.id, { note: v || undefined })}
                    className="text-xs text-stone-400"
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="text-[11px] text-stone-500">
          Clique em um texto para editar. As anotações ficam salvas neste navegador.
          {!saved && <span className="text-amber-300"> Este navegador não deixou salvar.</span>}
        </p>
      </section>

      {/* Testes de Dano pelas Costas */}
      <section className="rounded-2xl frame-gold bg-stone-900/80 p-4 sm:p-5 space-y-4">
        <div>
          <h3 className="font-bold text-stone-100 flex items-center gap-2">
            <Calculator className="w-4 h-4 text-amber-300" />
            Testes de Dano pelas Costas
          </h3>
          <p className="text-xs text-stone-400 mt-1">
            Registre o Dano pelas Costas e o dano que você mediu em cada teste. O site calcula quanto o dano mudou de um
            teste para o outro.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            addTest();
          }}
          className="flex flex-wrap items-end gap-3"
        >
          <label className="space-y-1">
            <span className="block text-xs text-stone-400">Dano pelas Costas</span>
            <span className="flex items-center gap-1">
              <input
                value={backText}
                onChange={(e) => setBackText(e.target.value)}
                inputMode="decimal"
                placeholder="100"
                className="w-24 bg-stone-950 border border-stone-700 focus:border-amber-400 rounded-lg px-3 py-2 text-base font-mono font-bold text-stone-50 focus:outline-none"
              />
              <span className="text-stone-400 font-mono">%</span>
            </span>
          </label>
          <label className="space-y-1">
            <span className="block text-xs text-stone-400">Dano medido</span>
            <input
              value={damageText}
              onChange={(e) => setDamageText(e.target.value)}
              inputMode="decimal"
              placeholder="Ex: 1250000"
              className="w-40 bg-stone-950 border border-stone-700 focus:border-amber-400 rounded-lg px-3 py-2 text-base font-mono font-bold text-stone-50 focus:outline-none"
            />
          </label>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 text-stone-950 font-bold text-sm px-3 py-2.5 hover:bg-amber-300 cursor-pointer min-h-10"
          >
            <Plus className="w-4 h-4" />
            Registrar teste
          </button>
        </form>

        <div className="overflow-x-auto">
          {rows.length === 0 ? (
            <p className="text-sm text-stone-400">Nenhum teste registrado.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-stone-400 border-b border-stone-800">
                  <th className="py-2 pr-3 font-semibold">Dano pelas Costas</th>
                  <th className="py-2 pr-3 font-semibold text-right">Dano medido</th>
                  <th className="py-2 pr-3 font-semibold text-right">Mudança no dano</th>
                  <th className="py-2 pr-3 font-semibold text-right">Por 1% de costas</th>
                  <th className="py-2 w-10"><span className="sr-only">Apagar</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800/80">
                {rows.map(({ t, gain, perPoint }, i) => (
                  <tr key={t.id}>
                    <td className="py-2.5 pr-3 font-mono text-stone-200 whitespace-nowrap">
                      {i > 0 && (
                        <span className="text-stone-500">{formatNumberBR(tests[i - 1].back, 2)}% → </span>
                      )}
                      {formatNumberBR(t.back, 2)}%
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-stone-300 text-right whitespace-nowrap">
                      {formatNumberBR(t.damage, 2)}
                    </td>
                    <td className="py-2.5 pr-3 text-right whitespace-nowrap">
                      {gain === undefined ? (
                        <span className="text-xs text-stone-500">referência</span>
                      ) : (
                        <>
                          <span className={`font-mono font-bold ${gain >= 0 ? 'text-amber-200' : 'text-rose-300'}`}>
                            {gain >= 0 ? '+' : ''}
                            {formatNumberBR(gain, 2, 2)}%
                          </span>
                          <span
                            className="ml-2 inline-block h-1.5 rounded-full bg-amber-400/70 align-middle"
                            style={{ width: `${Math.max(4, (Math.max(0, gain) / maxGain) * 48)}px` }}
                            aria-hidden="true"
                          />
                        </>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-stone-400 text-right whitespace-nowrap">
                      {perPoint === undefined ? '' : `${formatNumberBR(perPoint, 3, 3)}%`}
                    </td>
                    <td className="py-1">
                      <button
                        type="button"
                        onClick={() => saveTests(tests.filter((x) => x.id !== t.id))}
                        aria-label={`Apagar teste de ${formatNumberBR(t.back, 2)}%`}
                        className="w-9 h-9 flex items-center justify-center rounded-lg text-stone-500 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <p className="text-[11px] text-stone-500">
          Os três primeiros testes vêm dos ganhos que você mediu (70→80% = +5% e 80→90% = +4,7%), com o dano de 70%
          como referência 100. Troque pelos danos reais ou apague quando quiser.
        </p>
      </section>

      <DamageComparator base={base} tests={tests.map((t) => ({ back: t.back, damage: t.damage }))} />
    </div>
  );
};
