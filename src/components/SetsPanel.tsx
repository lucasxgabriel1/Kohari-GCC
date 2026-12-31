import React, { useState } from 'react';
import { Check, Plus, Trash2, RotateCcw, Pencil, X } from 'lucide-react';
import { GC_CHARACTERS } from '../data/gcCharacters';
import { Portrait } from './CharacterPortrait';

export type PieceCat = 'arma' | 'armadura' | 'acessorio';

interface Piece {
  id: string;
  name: string;
  cat: PieceCat;
}

interface GearSet {
  id: string;
  name: string;
  pieces: Piece[];
}

interface SetsState {
  sets: GearSet[];
  /** owned[set][peça][personagem] = true */
  owned: Record<string, Record<string, Record<string, true>>>;
  selected: string | null;
}

const KEY = 'kohari-sets-v1';

/** Personagens com 4 armas (uma por classe): a coluna de arma mostra 4 caixinhas */
const FOUR_WEAPONS = new Set(['arme', 'amy', 'jin', 'elesis', 'lire', 'ryan', 'mari', 'sieghart', 'ronan', 'lass']);
const slotsFor = (piece: { cat: PieceCat }, charId: string) => (piece.cat === 'arma' && FOUR_WEAPONS.has(charId) ? 4 : 1);
/** a 1ª arma usa a chave antiga (id do personagem); as outras, "id#2", "id#3", "id#4" */
const slotKey = (charId: string, slot: number) => (slot === 1 ? charId : `${charId}#${slot}`);

const CATS: { id: PieceCat; label: string; color: string }[] = [
  { id: 'arma', label: 'Armas', color: 'text-rose-300' },
  { id: 'armadura', label: 'Armaduras', color: 'text-emerald-300' },
  { id: 'acessorio', label: 'Acessórios', color: 'text-sky-300' },
];
const CAT_SINGULAR: Record<PieceCat, string> = { arma: 'Arma', armadura: 'Armadura', acessorio: 'Acessório' };

const VOID_PIECES: Piece[] = [
  { id: 'arma', name: 'Arma', cat: 'arma' },
  { id: 'elmo', name: 'Elmo', cat: 'armadura' },
  { id: 'cota', name: 'Cota', cat: 'armadura' },
  { id: 'calca', name: 'Calça', cat: 'armadura' },
  { id: 'luva', name: 'Luva', cat: 'armadura' },
  { id: 'bota', name: 'Bota', cat: 'armadura' },
  { id: 'capa', name: 'Capa', cat: 'armadura' },
  { id: 'diadema', name: 'Diadema', cat: 'acessorio' },
  { id: 'mascara', name: 'Máscara', cat: 'acessorio' },
  { id: 'asa', name: 'Asa', cat: 'acessorio' },
  { id: 'faca', name: 'Faca', cat: 'acessorio' },
  { id: 'escudo', name: 'Escudo', cat: 'acessorio' },
];

/** Atualiza o set Void salvo para a lista completa de peças, na ordem certa,
 *  mantendo as marcações e as peças extras que a pessoa criou */
const upgradeVoid = (sets: GearSet[]): GearSet[] =>
  sets.map((set) => {
    if (set.id !== 'void') return set;
    const known = new Set(VOID_PIECES.map((p) => p.id));
    const extras = set.pieces.filter((p) => !known.has(p.id));
    const merged = VOID_PIECES.map((p) => set.pieces.find((q) => q.id === p.id) ?? p);
    // extras entram no fim do grupo (tipo) delas
    const out: Piece[] = [];
    (['arma', 'armadura', 'acessorio'] as PieceCat[]).forEach((cat) => {
      out.push(...merged.filter((p) => p.cat === cat), ...extras.filter((p) => p.cat === cat));
    });
    return { ...set, pieces: out };
  });

const EXTRA_DEFAULT_SETS: GearSet[] = [
  {
    id: 'caos',
    name: 'Conjunto do Caos',
    pieces: [
      { id: 'piercing', name: 'Piercing do Caos', cat: 'acessorio' },
      { id: 'brinco', name: 'Brinco do Caos', cat: 'acessorio' },
    ],
  },
  {
    id: 'clausto',
    name: 'Clausto',
    pieces: [
      { id: 'clausto3', name: 'Clausto 3', cat: 'acessorio' },
      { id: 'clausto4', name: 'Clausto 4', cat: 'acessorio' },
    ],
  },
];

/** Adiciona (uma vez só) os sets padrão novos para quem já tinha dados salvos */
const addExtraDefaults = (sets: GearSet[]): GearSet[] => [
  ...sets,
  ...EXTRA_DEFAULT_SETS.filter((d) => !sets.some((s) => s.id === d.id)),
];

const DEFAULT: SetsState = {
  sets: [
    {
      id: 'void',
      name: 'Void',
      pieces: VOID_PIECES,
    },
    ...EXTRA_DEFAULT_SETS,
  ],
  owned: {},
  selected: 'void',
};

const load = (): SetsState => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const p = JSON.parse(raw);
    return {
      sets: Array.isArray(p.sets)
        ? (() => {
            const base = p.voidV2 ? p.sets : upgradeVoid(p.sets);
            return p.extrasV3 ? base : addExtraDefaults(base);
          })()
        : DEFAULT.sets,
      owned: p.owned && typeof p.owned === 'object' ? p.owned : {},
      selected: typeof p.selected === 'string' ? p.selected : null,
    };
  } catch {
    return DEFAULT;
  }
};

const uid = () => Math.random().toString(36).slice(2, 9);

const SetTag: React.FC = () => (
  <span className="rounded-md bg-amber-400/15 border border-amber-400/40 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-300">SET</span>
);

const inputCls =
  'bg-stone-950 border border-stone-700 focus:border-amber-400 rounded-lg px-3 py-2 text-base sm:text-sm text-stone-100 focus:outline-none';

export const SetsPanel: React.FC = () => {
  const [state, setState] = useState<SetsState>(load);
  const [newSet, setNewSet] = useState('');
  const [editing, setEditing] = useState(false);
  const [pieceName, setPieceName] = useState('');
  const [pieceCat, setPieceCat] = useState<PieceCat>('armadura');

  const update = (next: SetsState) => {
    setState(next);
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...next, voidV2: true, extrasV3: true }));
    } catch {
      /* sem armazenamento */
    }
  };

  const current = state.sets.find((s) => s.id === state.selected) ?? null;
  const total = GC_CHARACTERS.length;

  const hasSlot = (set: GearSet, pieceId: string, key: string) => !!state.owned[set.id]?.[pieceId]?.[key];
  /** quantas partes da peça o personagem já tem (0 a 1, ou 0 a 4 nas armas de quem tem 4) */
  const gotOf = (set: GearSet, p: Piece, charId: string) => {
    let n = 0;
    for (let i = 1; i <= slotsFor(p, charId); i++) if (hasSlot(set, p.id, slotKey(charId, i))) n++;
    return n;
  };
  const has = (set: GearSet, p: Piece, charId: string) => gotOf(set, p, charId) === slotsFor(p, charId);
  const setProgress = (set: GearSet) => {
    let n = 0;
    let max = 0;
    set.pieces.forEach((p) =>
      GC_CHARACTERS.forEach((c) => {
        n += gotOf(set, p, c.id);
        max += slotsFor(p, c.id);
      })
    );
    const complete = GC_CHARACTERS.filter((c) => set.pieces.length > 0 && set.pieces.every((p) => has(set, p, c.id))).length;
    return { n, max, complete };
  };

  /** marca/desmarca chaves (personagem ou personagem#arma) de uma peça */
  const setKeys = (set: GearSet, pieceId: string, keys: string[], value: boolean) => {
    const bySet = { ...(state.owned[set.id] ?? {}) };
    const col = { ...(bySet[pieceId] ?? {}) };
    keys.forEach((k) => (value ? (col[k] = true) : delete col[k]));
    bySet[pieceId] = col;
    update({ ...state, owned: { ...state.owned, [set.id]: bySet } });
  };

  const addSet = () => {
    const name = newSet.trim();
    if (!name) return;
    const id = `set-${uid()}`;
    update({ ...state, sets: [...state.sets, { id, name, pieces: [] }], selected: id });
    setNewSet('');
    setEditing(true);
  };

  const removeSet = (id: string) => {
    if (!window.confirm('Remover este set e tudo que foi marcado nele?')) return;
    const owned = { ...state.owned };
    delete owned[id];
    const sets = state.sets.filter((s) => s.id !== id);
    update({ sets, owned, selected: sets[0]?.id ?? null });
    setEditing(false);
  };

  const renameSet = (id: string, name: string) =>
    update({ ...state, sets: state.sets.map((s) => (s.id === id ? { ...s, name } : s)) });

  const addPiece = () => {
    const name = pieceName.trim();
    if (!name || !current) return;
    update({
      ...state,
      sets: state.sets.map((s) => (s.id === current.id ? { ...s, pieces: [...s.pieces, { id: `p-${uid()}`, name, cat: pieceCat }] } : s)),
    });
    setPieceName('');
  };

  const removePiece = (pieceId: string) => {
    if (!current) return;
    const bySet = { ...(state.owned[current.id] ?? {}) };
    delete bySet[pieceId];
    update({
      ...state,
      sets: state.sets.map((s) => (s.id === current.id ? { ...s, pieces: s.pieces.filter((p) => p.id !== pieceId) } : s)),
      owned: { ...state.owned, [current.id]: bySet },
    });
  };

  // peças na ordem Armas → Armaduras → Acessórios
  const groups = current ? CATS.map((c) => ({ ...c, pieces: current.pieces.filter((p) => p.cat === c.id) })).filter((g) => g.pieces.length) : [];
  const ordered = groups.flatMap((g) => g.pieces);
  const groupStarts = new Set(groups.slice(1).map((g) => g.pieces[0].id));

  return (
    <div className="space-y-5">
      <p className="text-sm text-stone-400">
        Equipamentos que você está montando aos poucos. O que você marca aqui fica salvo e não zera.
      </p>

      {/* Lista de sets */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {state.sets.map((s) => {
          const { n, max, complete } = setProgress(s);
          const active = s.id === state.selected;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                update({ ...state, selected: s.id });
                setEditing(false);
              }}
              aria-pressed={active}
              className={`text-left rounded-xl border px-3 py-2.5 cursor-pointer transition-colors ${
                active ? 'border-amber-400/70 bg-stone-800/80' : 'border-stone-800 bg-stone-900/70 hover:border-stone-600'
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-stone-100 truncate">{s.name}</span>
                <SetTag />
              </span>
              <span className="block font-mono font-bold text-lg text-amber-200 mt-0.5">{max ? Math.round((n / max) * 100) : 0}%</span>
              <span className="block h-1.5 rounded-full bg-stone-800 overflow-hidden mt-1">
                <span className="block h-full bg-amber-400" style={{ width: `${max ? (n / max) * 100 : 0}%` }} />
              </span>
              <span className="block text-[11px] text-stone-500 mt-1">
                {s.pieces.length} {s.pieces.length === 1 ? 'peça' : 'peças'} · {complete}/{total} completos
              </span>
            </button>
          );
        })}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addSet();
          }}
          className="rounded-xl border border-dashed border-stone-700 px-3 py-2.5 flex flex-col gap-2 justify-center"
        >
          <input value={newSet} onChange={(e) => setNewSet(e.target.value)} placeholder="Nome do novo set" aria-label="Nome do novo set" className={inputCls} />
          <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-100 text-sm font-semibold px-3 py-1.5 cursor-pointer">
            <Plus className="w-4 h-4" />
            Novo set
          </button>
        </form>
      </div>

      {current && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-xl font-bold text-stone-50">
              <SetTag />
              {current.name}
            </h3>
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              aria-expanded={editing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-900 px-3 py-2 text-sm font-semibold text-stone-200 hover:border-amber-400/60 cursor-pointer min-h-10"
            >
              {editing ? <X className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
              {editing ? 'Fechar edição' : 'Editar set'}
            </button>
          </div>

          {editing && (
            <div className="rounded-2xl bg-stone-900/70 border border-stone-800 p-4 sm:p-5 space-y-4">
              <label className="flex flex-wrap items-center gap-3 text-sm text-stone-300">
                Nome do set
                <input value={current.name} onChange={(e) => renameSet(current.id, e.target.value)} className={`${inputCls} flex-1 min-w-40`} />
              </label>
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-stone-200">Peças</p>
                {current.pieces.length === 0 && <p className="text-sm text-stone-500">Nenhuma peça ainda. Adicione abaixo.</p>}
                <ul className="flex flex-wrap gap-1.5">
                  {ordered.map((p) => (
                    <li key={p.id} className="inline-flex items-center gap-1 rounded-lg bg-stone-950/60 border border-stone-800 pl-3 pr-1 py-1 text-sm text-stone-100">
                      {p.name}
                      <span className="text-xs text-stone-500">· {CAT_SINGULAR[p.cat]}</span>
                      <button
                        type="button"
                        onClick={() => removePiece(p.id)}
                        aria-label={`Remover ${p.name}`}
                        className="w-7 h-7 flex items-center justify-center rounded-md text-stone-500 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addPiece();
                }}
                className="flex flex-wrap gap-2"
              >
                <input value={pieceName} onChange={(e) => setPieceName(e.target.value)} placeholder="Ex.: Luva, Capacete, Anel" aria-label="Nome da peça" className={`${inputCls} flex-1 min-w-36`} />
                <select value={pieceCat} onChange={(e) => setPieceCat(e.target.value as PieceCat)} aria-label="Tipo da peça" className="bg-stone-950 border border-stone-700 focus:border-amber-400 rounded-lg px-2 py-2 text-sm text-stone-100 focus:outline-none">
                  {CATS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {CAT_SINGULAR[c.id]}
                    </option>
                  ))}
                </select>
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 text-stone-950 font-bold text-sm px-3 py-2 hover:bg-amber-300 cursor-pointer">
                  <Plus className="w-4 h-4" />
                  Adicionar peça
                </button>
              </form>
              <button
                type="button"
                onClick={() => removeSet(current.id)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-300/80 hover:text-rose-300 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Remover set
              </button>
            </div>
          )}

          {ordered.length > 0 && (
            <div className={`rounded-2xl border border-stone-800 bg-stone-900/60 overflow-x-auto ${ordered.length <= 2 ? 'w-fit max-w-full' : ''}`}>
              <table className={`text-sm border-collapse ${ordered.length <= 2 ? '' : 'w-full'}`}>
                <thead>
                  <tr className="text-xs">
                    <th rowSpan={2} className="sticky left-0 z-10 bg-stone-900 text-left font-display font-bold text-base 2xl:text-lg text-stone-50 tracking-wide px-3 2xl:px-4 py-2 border-b border-stone-800 min-w-32 sm:min-w-40 2xl:min-w-48">
                      Personagens
                    </th>
                    {groups.map((g, i) => (
                      <th key={g.id} colSpan={g.pieces.length} className={`px-2 pt-2 pb-1 font-bold ${g.color} border-b border-stone-800/60 ${i > 0 ? 'border-l border-stone-800' : ''}`}>
                        {g.label}
                      </th>
                    ))}
                  </tr>
                  <tr className="text-xs">
                    {ordered.map((p) => {
                      const n = GC_CHARACTERS.filter((c) => has(current, p, c.id)).length;
                      const allKeys = GC_CHARACTERS.flatMap((c) => Array.from({ length: slotsFor(p, c.id) }, (_, i) => slotKey(c.id, i + 1)));
                      return (
                        <th key={p.id} className={`px-1 2xl:px-2 py-2.5 2xl:py-3 font-semibold border-b border-stone-800 min-w-[3.6rem] 2xl:min-w-[5rem] ${groupStarts.has(p.id) ? 'border-l border-stone-800' : ''}`}>
                          <span className="block text-sm text-stone-100">{p.name}</span>
                          <span className="block text-[10px] text-stone-500 font-mono">
                            {n}/{total}
                          </span>
                          <button
                            type="button"
                            onClick={() => setKeys(current, p.id, allKeys, n < total)}
                            className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-stone-500 hover:text-amber-300 cursor-pointer"
                          >
                            {n < total ? <Check className="w-3 h-3" /> : <RotateCcw className="w-3 h-3" />}
                            {n < total ? 'todos' : 'limpar'}
                          </button>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {GC_CHARACTERS.map((ch) => {
                    const got = ordered.reduce((a, p) => a + gotOf(current, p, ch.id), 0);
                    const need = ordered.reduce((a, p) => a + slotsFor(p, ch.id), 0);
                    const complete = got === need;
                    return (
                      <tr key={ch.id} className="border-b border-stone-800/60 last:border-b-0 hover:bg-stone-800/30">
                        <td className="sticky left-0 z-10 bg-stone-900 px-3 2xl:px-4 py-1.5 2xl:py-2.5">
                          <span className="flex items-center gap-2.5">
                            <Portrait char={ch} size={44} />
                            <span className="min-w-0">
                              <span className={`block font-semibold ${complete ? 'text-emerald-300' : 'text-stone-100'}`}>{ch.name}</span>
                              <span className={`block text-[11px] ${complete ? 'text-emerald-400/80 font-semibold' : 'text-stone-500'}`}>
                                {complete ? 'Set completo' : `${got}/${need}`}
                              </span>
                            </span>
                          </span>
                        </td>
                        {ordered.map((p) => {
                          const ok = has(current, p, ch.id);
                          const slots = slotsFor(p, ch.id);
                          if (slots > 1) {
                            return (
                              <td key={p.id} className={`text-center px-1 2xl:px-2 py-2 2xl:py-3 ${groupStarts.has(p.id) ? 'border-l border-stone-800' : ''}`}>
                                <span
                                  role="group"
                                  aria-label={`${p.name} ${current.name} de ${ch.name}: ${gotOf(current, p, ch.id)} de ${slots}`}
                                  className={`inline-flex gap-1 2xl:gap-1.5 rounded-lg p-0.5 ${ok ? 'bg-emerald-400/15 ring-1 ring-emerald-400/50' : ''}`}
                                >
                                  {Array.from({ length: slots }, (_, i) => {
                                    const k = slotKey(ch.id, i + 1);
                                    const on = hasSlot(current, p.id, k);
                                    return (
                                      <button
                                        key={k}
                                        type="button"
                                        role="checkbox"
                                        aria-checked={on}
                                        aria-label={`${p.name} ${i + 1} ${current.name} de ${ch.name}`}
                                        title={`${p.name} ${i + 1}`}
                                        onClick={() => setKeys(current, p.id, [k], !on)}
                                        className={`w-7 h-9 2xl:w-9 2xl:h-11 inline-flex items-center justify-center rounded-md border-2 text-[11px] font-bold cursor-pointer ${
                                          on ? 'bg-emerald-400 border-emerald-300 text-stone-950' : 'border-stone-700 bg-stone-950/60 text-stone-500 hover:border-emerald-400/70'
                                        }`}
                                      >
                                        {on ? <Check className="w-4 h-4" strokeWidth={3} /> : i + 1}
                                      </button>
                                    );
                                  })}
                                </span>
                              </td>
                            );
                          }
                          return (
                            <td key={p.id} className={`text-center px-1 2xl:px-2 py-2 2xl:py-3 ${groupStarts.has(p.id) ? 'border-l border-stone-800' : ''}`}>
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={ok}
                                aria-label={`${p.name} ${current.name} de ${ch.name}`}
                                onClick={() => setKeys(current, p.id, [ch.id], !ok)}
                                className={`w-9 h-9 2xl:w-11 2xl:h-11 inline-flex items-center justify-center rounded-lg border-2 cursor-pointer ${
                                  ok ? 'bg-emerald-400 border-emerald-300 text-stone-950' : 'border-stone-700 bg-stone-950/60 hover:border-emerald-400/70'
                                }`}
                              >
                                {ok && <Check className="w-5 h-5" strokeWidth={3} />}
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
        </section>
      )}
    </div>
  );
};
