import React, { useEffect, useMemo, useState } from "react";
import {
  CalendarCheck,
  Settings2,
  Plus,
  Trash2,
  RotateCcw,
  Check,
} from "lucide-react";
import { GC_CHARACTERS } from "../data/gcCharacters";
import { Portrait } from "./CharacterPortrait";
import { SetsPanel } from "./SetsPanel";

type Period = "semanal" | "diario";

interface ContentDef {
  id: string;
  name: string;
  period: Period;
}

interface Settings {
  /** Hora em que as diárias (e semanais, no dia escolhido) renovam, 0 a 23 */
  resetHour: number;
  /** Dia da semana em que as semanais renovam: 0 = domingo ... 6 = sábado */
  weeklyDay: number;
}

interface ChecklistState {
  contents: ContentDef[];
  /** checks[conteúdo][personagem] = momento (ISO) em que foi marcado */
  checks: Record<string, Record<string, string>>;
  settings: Settings;
}

const KEY = "kohari-diarias-semanais-v1";
const VIEW_KEY = "kohari-diarias-filtro-v1";
type View = "todos" | Period | "sets";

const loadView = (): View => {
  try {
    const v = localStorage.getItem(VIEW_KEY);
    return v === "semanal" || v === "diario" || v === "sets" ? v : "todos";
  } catch {
    return "todos";
  }
};

const DEFAULT_STATE: ChecklistState = {
  contents: [
    { id: "void1", name: "Void 1", period: "semanal" },
    { id: "void2", name: "Void 2", period: "semanal" },
    { id: "void3", name: "Void 3", period: "semanal" },
    { id: "void4", name: "Void 4", period: "semanal" },
    { id: "10f", name: "10F", period: "diario" },
  ],
  checks: {},
  settings: { resetHour: 0, weeklyDay: 1 },
};

const WEEKDAYS = [
  "domingo",
  "segunda-feira",
  "terça-feira",
  "quarta-feira",
  "quinta-feira",
  "sexta-feira",
  "sábado",
];

const load = (): ChecklistState => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);
    return {
      contents: Array.isArray(parsed.contents)
        ? parsed.contents
        : DEFAULT_STATE.contents,
      checks:
        parsed.checks && typeof parsed.checks === "object" ? parsed.checks : {},
      settings: { ...DEFAULT_STATE.settings, ...(parsed.settings ?? {}) },
    };
  } catch {
    return DEFAULT_STATE;
  }
};

/** Último momento em que o conteúdo renovou (antes de `now`) */
function lastReset(period: Period, s: Settings, now: Date): Date {
  const d = new Date(now);
  d.setHours(s.resetHour, 0, 0, 0);
  if (d > now) d.setDate(d.getDate() - 1);
  if (period === "semanal") {
    const back = (d.getDay() - s.weeklyDay + 7) % 7;
    d.setDate(d.getDate() - back);
  }
  return d;
}

function nextReset(period: Period, s: Settings, now: Date): Date {
  const last = lastReset(period, s, now);
  const next = new Date(last);
  next.setDate(next.getDate() + (period === "semanal" ? 7 : 1));
  return next;
}

const untilText = (target: Date, now: Date) => {
  const mins = Math.max(
    0,
    Math.round((target.getTime() - now.getTime()) / 60000),
  );
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}min`;
  return `${m}min`;
};

export const DailiesSection: React.FC = () => {
  const [state, setState] = useState<ChecklistState>(load);
  const [now, setNow] = useState(() => new Date());
  const [showSettings, setShowSettings] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPeriod, setNewPeriod] = useState<Period>("diario");
  const [view, setViewState] = useState<View>(loadView);
  const setView = (v: View) => {
    setViewState(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* ignora */
    }
  };

  // atualiza o relógio a cada minuto (zera as caixinhas na hora da renovação)
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const update = (next: ChecklistState) => {
    setState(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* sem armazenamento: fica só nesta página */
    }
  };

  // semanais primeiro, depois diários (na ordem em que foram cadastrados)
  const allContents = useMemo(
    () => [
      ...state.contents.filter((c) => c.period === "semanal"),
      ...state.contents.filter((c) => c.period === "diario"),
    ],
    [state.contents],
  );
  const contents =
    view === "todos" || view === "sets"
      ? allContents
      : allContents.filter((c) => c.period === view);

  const isDone = (c: ContentDef, charId: string) => {
    const at = state.checks[c.id]?.[charId];
    return !!at && new Date(at) >= lastReset(c.period, state.settings, now);
  };

  const toggle = (c: ContentDef, charId: string) => {
    const col = { ...(state.checks[c.id] ?? {}) };
    if (isDone(c, charId)) delete col[charId];
    else col[charId] = new Date().toISOString();
    update({ ...state, checks: { ...state.checks, [c.id]: col } });
  };

  const setColumn = (c: ContentDef, done: boolean) => {
    const stamp = new Date().toISOString();
    const col: Record<string, string> = {};
    if (done) GC_CHARACTERS.forEach((ch) => (col[ch.id] = stamp));
    update({ ...state, checks: { ...state.checks, [c.id]: col } });
  };

  const total = GC_CHARACTERS.length;
  const doneCount = (c: ContentDef) =>
    GC_CHARACTERS.filter((ch) => isDone(c, ch.id)).length;
  const weeklyCount = contents.filter((c) => c.period === "semanal").length;

  const addContent = () => {
    const name = newName.trim();
    if (!name) return;
    update({
      ...state,
      contents: [
        ...state.contents,
        { id: `c-${Date.now().toString(36)}`, name, period: newPeriod },
      ],
    });
    setNewName("");
  };

  const removeContent = (id: string) => {
    const checks = { ...state.checks };
    delete checks[id];
    update({
      ...state,
      contents: state.contents.filter((c) => c.id !== id),
      checks,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-stone-50 leading-tight">
            Diárias e semanais
          </h2>
          <p className="text-sm text-stone-400 mt-0.5">
            Marque o que já fez com cada personagem e acompanhe os sets que está
            montando.
          </p>
        </div>
        {view !== "sets" && (
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            aria-expanded={showSettings}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-900 px-3 py-2 text-sm font-semibold text-stone-200 hover:border-amber-400/60 cursor-pointer min-h-10"
          >
            <Settings2 className="w-4 h-4" />
            Configurar
          </button>
        )}
      </div>

      {/* Configurações: horário de renovação e lista de conteúdos */}
      {showSettings && view !== "sets" && (
        <section className="rounded-2xl bg-stone-900/70 border border-stone-800 p-4 sm:p-5 grid lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h3 className="font-bold text-stone-100">Quando renova</h3>
            <label className="flex items-center justify-between gap-3 text-sm text-stone-300">
              Horário da renovação
              <select
                value={state.settings.resetHour}
                onChange={(e) =>
                  update({
                    ...state,
                    settings: {
                      ...state.settings,
                      resetHour: Number(e.target.value),
                    },
                  })
                }
                className="bg-stone-950 border border-stone-700 focus:border-amber-400 rounded-lg px-2 py-2 text-sm text-stone-100 focus:outline-none"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, "0")}:00
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center justify-between gap-3 text-sm text-stone-300">
              Dia das semanais
              <select
                value={state.settings.weeklyDay}
                onChange={(e) =>
                  update({
                    ...state,
                    settings: {
                      ...state.settings,
                      weeklyDay: Number(e.target.value),
                    },
                  })
                }
                className="bg-stone-950 border border-stone-700 focus:border-amber-400 rounded-lg px-2 py-2 text-sm text-stone-100 focus:outline-none"
              >
                {WEEKDAYS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-xs text-stone-500">
              Horário do seu computador ou celular.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="font-bold text-stone-100">Conteúdos</h3>
            <ul className="space-y-1.5">
              {allContents.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-stone-950/60 border border-stone-800 px-3 py-1.5"
                >
                  <span className="text-sm text-stone-100">
                    {c.name}{" "}
                    <span className="text-xs text-stone-500">
                      · {c.period === "semanal" ? "semanal" : "diário"}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeContent(c.id)}
                    aria-label={`Remover ${c.name}`}
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-stone-500 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addContent();
              }}
              className="flex flex-wrap gap-2"
            >
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nome do conteúdo"
                aria-label="Nome do conteúdo"
                className="flex-1 min-w-36 bg-stone-950 border border-stone-700 focus:border-amber-400 rounded-lg px-3 py-2 text-base sm:text-sm text-stone-100 focus:outline-none"
              />
              <select
                value={newPeriod}
                onChange={(e) => setNewPeriod(e.target.value as Period)}
                aria-label="Frequência"
                className="bg-stone-950 border border-stone-700 focus:border-amber-400 rounded-lg px-2 py-2 text-sm text-stone-100 focus:outline-none"
              >
                <option value="diario">Diário</option>
                <option value="semanal">Semanal</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 text-stone-950 font-bold text-sm px-3 py-2 hover:bg-amber-300 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Adicionar
              </button>
            </form>
          </div>
        </section>
      )}

      {/* Filtro: todos, semanais ou diários */}
      <div
        role="tablist"
        aria-label="Mostrar conteúdos"
        className="inline-flex rounded-xl border border-stone-800 bg-stone-900/70 p-1 gap-1"
      >
        {(
          [
            ["todos", "Todos"],
            ["semanal", "Semanais"],
            ["diario", "Diários"],
            ["sets", "Sets"],
          ] as [View, string][]
        ).map(([v, label]) => {
          const n =
            v === "sets"
              ? null
              : v === "todos"
                ? allContents.length
                : allContents.filter((c) => c.period === v).length;
          const active = view === v;
          return (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setView(v)}
              className={`px-3.5 py-2 rounded-lg text-sm font-semibold cursor-pointer min-h-10 ${
                active
                  ? "bg-amber-400 text-stone-950"
                  : "text-stone-300 hover:bg-stone-800"
              }`}
            >
              {v === "sets" ? (
                <span className="inline-flex items-center gap-1.5">
                  {label}
                  <span
                    className={`rounded px-1 text-[9px] font-bold tracking-wider ${active ? "bg-stone-950/20 text-stone-900" : "bg-amber-400/15 text-amber-300"}`}
                  >
                    SET
                  </span>
                </span>
              ) : (
                <>
                  {label}{" "}
                  <span
                    className={active ? "text-stone-800" : "text-stone-500"}
                  >
                    ({n})
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {view === "sets" ? (
        <SetsPanel />
      ) : (
        <>
          {/* Resumo por conteúdo */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {contents.map((c) => {
              const n = doneCount(c);
              return (
                <div
                  key={c.id}
                  className="rounded-xl bg-stone-900/70 border border-stone-800 px-3 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-stone-100">
                      {c.name}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wide ${c.period === "semanal" ? "text-violet-300" : "text-sky-300"}`}
                    >
                      {c.period === "semanal" ? "Semanal" : "Diário"}
                    </span>
                  </div>
                  <p className="font-mono font-bold text-lg text-amber-200 mt-0.5">
                    {n}/{total}
                  </p>
                  <div className="h-1.5 rounded-full bg-stone-800 overflow-hidden mt-1">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${(n / total) * 100}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-stone-500 mt-1">
                    Renova em{" "}
                    {untilText(nextReset(c.period, state.settings, now), now)}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Checklist */}
          {contents.length === 0 ? (
            <p className="text-sm text-stone-400">
              {allContents.length === 0
                ? 'Nenhum conteúdo cadastrado. Clique em "Configurar" para adicionar.'
                : `Nenhum conteúdo ${view === "semanal" ? "semanal" : "diário"} cadastrado. Clique em "Configurar" para adicionar.`}
            </p>
          ) : (
            <div
              className={`rounded-2xl border border-stone-800 bg-stone-900/60 overflow-x-auto ${contents.length <= 2 ? "w-fit max-w-full" : ""}`}
            >
              <table
                className={`text-sm border-collapse ${contents.length <= 2 ? "" : "w-full"}`}
              >
                <thead>
                  <tr className="text-xs text-stone-400">
                    <th
                      rowSpan={2}
                      className="sticky left-0 z-10 bg-stone-900 text-left font-display font-bold text-base 2xl:text-lg text-stone-50 tracking-wide px-3 py-2 border-b border-stone-800 min-w-32 sm:min-w-40"
                    >
                      Personagens
                    </th>
                    {weeklyCount > 0 && (
                      <th
                        colSpan={weeklyCount}
                        className="px-2 pt-2 pb-1 font-bold text-violet-300 border-b border-stone-800/60"
                      >
                        Semanais
                      </th>
                    )}
                    {contents.length - weeklyCount > 0 && (
                      <th
                        colSpan={contents.length - weeklyCount}
                        className="px-2 pt-2 pb-1 font-bold text-sky-300 border-b border-stone-800/60 border-l border-stone-800"
                      >
                        Diários
                      </th>
                    )}
                  </tr>
                  <tr className="text-xs text-stone-300">
                    {contents.map((c, i) => {
                      const n = doneCount(c);
                      const firstDaily = i === weeklyCount && i > 0;
                      return (
                        <th
                          key={c.id}
                          className={`px-2 py-2 font-semibold border-b border-stone-800 min-w-24 ${firstDaily ? "border-l border-stone-800" : ""}`}
                        >
                          <span className="block text-stone-100">{c.name}</span>
                          <button
                            type="button"
                            onClick={() => setColumn(c, n < total)}
                            className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-stone-500 hover:text-amber-300 cursor-pointer"
                            title={
                              n < total
                                ? `Marcar ${c.name} em todos`
                                : `Desmarcar ${c.name} em todos`
                            }
                          >
                            {n < total ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <RotateCcw className="w-3 h-3" />
                            )}
                            {n < total ? "todos" : "limpar"}
                          </button>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {GC_CHARACTERS.map((ch) => {
                    const doneRow = contents.filter((c) =>
                      isDone(c, ch.id),
                    ).length;
                    const complete = doneRow === contents.length;
                    return (
                      <tr
                        key={ch.id}
                        className="border-b border-stone-800/60 last:border-b-0 hover:bg-stone-800/30"
                      >
                        <td className="sticky left-0 z-10 bg-stone-900 px-3 py-1.5">
                          <span className="flex items-center gap-2.5">
                            <Portrait char={ch} />
                            <span className="min-w-0">
                              <span
                                className={`block font-semibold ${complete ? "text-emerald-300" : "text-stone-100"}`}
                              >
                                {ch.name}
                              </span>
                              <span className="block text-[11px] text-stone-500">
                                {doneRow}/{contents.length}
                              </span>
                            </span>
                          </span>
                        </td>
                        {contents.map((c, i) => {
                          const done = isDone(c, ch.id);
                          const firstDaily = i === weeklyCount && i > 0;
                          return (
                            <td
                              key={c.id}
                              className={`text-center px-2 py-1.5 ${firstDaily ? "border-l border-stone-800" : ""}`}
                            >
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={done}
                                aria-label={`${c.name} de ${ch.name}`}
                                onClick={() => toggle(c, ch.id)}
                                className={`w-9 h-9 inline-flex items-center justify-center rounded-lg border-2 cursor-pointer ${
                                  done
                                    ? "bg-amber-400 border-amber-300 text-stone-950"
                                    : "border-stone-700 bg-stone-950/60 hover:border-amber-400/70"
                                }`}
                              >
                                {done && (
                                  <Check className="w-5 h-5" strokeWidth={3} />
                                )}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <p className="text-[11px] text-stone-500 flex items-center gap-1.5">
            <CalendarCheck className="w-3.5 h-3.5" />
            As marcações ficam salvas neste navegador. Diários renovam todo dia
            às {String(state.settings.resetHour).padStart(2, "0")}:00; semanais,
            toda {WEEKDAYS[state.settings.weeklyDay]} no mesmo horário.
          </p>
        </>
      )}
    </div>
  );
};
