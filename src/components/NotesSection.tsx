import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Calculator } from 'lucide-react';
import { formatNumberBR } from '../utils/runeMath';
import { BaseStatsPanel, DamageComparator, EquivalencePanel, BaseStats, loadBase, saveBase } from './DamageComparator';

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

export const NotesSection: React.FC = () => {
  const [base, setBase] = useState<BaseStats>(loadBase);
  const updateBase = (b: BaseStats) => {
    setBase(b);
    saveBase(b);
  };
  const [saved, setSaved] = useState(true);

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
  const backPoints = useMemo(() => tests.map((t) => ({ back: t.back, damage: t.damage })), [tests]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-stone-50 leading-tight">Anotações</h2>
        <p className="text-sm text-stone-400 mt-0.5">
          Sua base de status, equivalências, testes de dano e o comparador do que rende mais dano.
        </p>
      </div>

      <BaseStatsPanel base={base} onChange={updateBase} />

      <EquivalencePanel base={base} tests={backPoints} />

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

      <DamageComparator base={base} tests={backPoints} />
    </div>
  );
};
