import React, { useState } from 'react';
import { Check, Plus, Pencil, Trash2, ArrowUp, ArrowDown, X, Sparkles, ArrowLeft, Sprout, Swords, Crown, ChevronDown, LucideIcon } from 'lucide-react';

export interface GuideStep {
  id: string;
  title: string;
  tip?: string;
}

interface Guide {
  id: string;
  /** Título em duas linhas: a 1ª em branco, a 2ª em destaque */
  title: string;
  highlight: string;
  subtitle: string;
  level: string;
  steps: GuideStep[];
}

interface GuideState {
  guides: Guide[];
  done: Record<string, string>; // id do passo -> quando marcou (ISO)
}

const KEY = 'kohari-guia-evolucao-v2';
const OLD_KEY = 'kohari-guia-evolucao-v1';

const INICIANTE_STEPS: GuideStep[] = [
  { id: 'ini-nivel-85', title: 'Upe todos os personagens para o nível 85' },
  {
    id: 'ini-despertar',
    title: 'Desperte os bonecos',
    tip: 'Despertar 10 bonecos para pegar todos os buffs, mas a recomendação é despertar todos os bonecos quando possível.',
  },
  {
    id: 'ini-personagem-principal',
    title: 'Escolha o personagem principal',
    tip:
      'O ideal agora é você escolher 2 personagens.\n' +
      '1º Um meta para buildar sua conta mais rápido ou, se for mono char, buildar seu boneco principal mais rápido.\n' +
      '2º Escolher um personagem que você goste da gameplay e buildar ele em paralelo com o personagem que vai carregar sua conta por ser do meta.\n\n' +
      'Caso o personagem escolhido como seu preferido esteja no meta, aí facilita as coisas.',
  },
  {
    id: 'ini-guilda',
    title: 'Procure uma guilda',
    tip:
      'Este link é para o Discord oficial do Grand Chase Classic e também leva direto para a seleção de guildas: https://discord.gg/977zCzsJb\n\n' +
      'Qual o objetivo de ter uma guilda?\n' +
      'Alguns conteúdos são facilitados em 10x se você tiver uma guilda.\n' +
      'Você pode procurar pessoas para jogar junto e também até fazer trade de conteúdos para facilitar seu farm (falaremos sobre isso mais para frente).',
  },
  {
    id: 'ini-torre-ilusoes',
    title: 'Torre das Ilusões',
    tip:
      'Subir os andares da torre com seus personagens mais fortes, mas os primeiros andares você vai conseguir fazer até com os bonecos nível 85.\n\n' +
      'O ideal é todos estarem no andar 30 para você farmar muito XP e subir de nível muito rápido.\n\n' +
      'Você pode tentar pedir ajuda na sua guilda ou fazer o trade que comentei mais cedo: você ajuda uma pessoa em um conteúdo X e a pessoa te ajuda a subir os andares da torre.',
  },
];

/** Passos padrão por guia. Passos novos aparecem para quem já tem o guia salvo,
 *  no lugar certo, a não ser que a pessoa já tenha visto (e talvez apagado) o passo. */
const DEFAULT_STEPS_BY_GUIDE: Record<string, GuideStep[]> = { iniciante: INICIANTE_STEPS };
const ALL_DEFAULT_IDS = Object.values(DEFAULT_STEPS_BY_GUIDE).flatMap((l) => l.map((x) => x.id));

/** Textos antigos dos passos padrão: se o passo salvo ainda tem um deles (não foi editado),
 *  troca pelo texto atual */
const OLD_DEFAULT_TIPS: Record<string, string[]> = {
  'ini-guilda': [
    'Este link é para o Discord oficial do Grand Chase Classic e também leva direto para a seleção de guildas: https://discord.gg/977zCzsJb',
  ],
};
const refreshDefaultTexts = (guides: Guide[]): Guide[] =>
  guides.map((g) => ({
    ...g,
    steps: g.steps.map((st) => {
      const olds = OLD_DEFAULT_TIPS[st.id];
      if (!olds || !olds.includes(st.tip ?? '')) return st;
      const cur = DEFAULT_STEPS_BY_GUIDE[g.id]?.find((d) => d.id === st.id);
      return cur ? { ...st, tip: cur.tip } : st;
    }),
  }));

/** Insere os passos padrão ainda não vistos, logo depois do passo padrão anterior que existir */
function addNewDefaults(guides: Guide[], seen: Set<string>): Guide[] {
  return guides.map((g) => {
    const defaults = DEFAULT_STEPS_BY_GUIDE[g.id];
    if (!defaults) return g;
    const steps = [...g.steps];
    defaults.forEach((d, i) => {
      if (seen.has(d.id) || steps.some((x) => x.id === d.id)) return;
      let at = 0;
      for (let j = i - 1; j >= 0; j--) {
        const k = steps.findIndex((x) => x.id === defaults[j].id);
        if (k >= 0) {
          at = k + 1;
          break;
        }
      }
      steps.splice(at, 0, d);
    });
    return { ...g, steps };
  });
}

/** Guias padrão */
export const DEFAULT_GUIDES: Guide[] = [
  { id: 'iniciante', title: 'Guia', highlight: 'Iniciante', subtitle: 'Primeiros passos no jogo', level: 'Iniciante', steps: INICIANTE_STEPS },
  { id: 'intermediario', title: 'Guia', highlight: 'Intermediário', subtitle: 'Fortalecendo os personagens', level: 'Intermediário', steps: [] },
  { id: 'endgame', title: 'Caminho para o', highlight: 'End Game', subtitle: 'Conteúdos mais difíceis', level: 'Avançado', steps: [] },
];

const load = (): GuideState => {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (Array.isArray(p.guides)) {
        // passos padrão que a pessoa já viu: não voltam se ela apagou
        const seen = new Set<string>(
          Array.isArray(p.seenDefaults) ? p.seenDefaults : p.seededV3 ? ['ini-nivel-85', 'ini-despertar'] : []
        );
        return { guides: refreshDefaultTexts(addNewDefaults(p.guides, seen)), done: p.done ?? {} };
      }
    }
    // versão anterior (lista única): os passos vão para o guia Iniciante
    const old = localStorage.getItem(OLD_KEY);
    if (old) {
      const p = JSON.parse(old);
      if (Array.isArray(p.steps) && p.steps.length)
        return {
          guides: DEFAULT_GUIDES.map((g) => (g.id === 'iniciante' ? { ...g, steps: p.steps } : g)),
          done: p.done ?? {},
        };
    }
  } catch {
    /* ignora */
  }
  return { guides: DEFAULT_GUIDES, done: {} };
};

/** Mostra o texto com os links (http/https) clicáveis; linhas que terminam em "?" viram subtítulo */
const linkify = (text: string, keyBase: string) =>
  text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a
        key={`${keyBase}-${i}`}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold text-amber-300 underline decoration-amber-300/40 underline-offset-2 hover:decoration-amber-300 break-all"
      >
        {part}
      </a>
    ) : (
      <React.Fragment key={`${keyBase}-${i}`}>{part}</React.Fragment>
    )
  );

const Linkified: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split('\n').map((line, i, all) => (
      <React.Fragment key={i}>
        {line.trim().endsWith('?') ? <strong className="font-semibold text-stone-100">{linkify(line, `l${i}`)}</strong> : linkify(line, `l${i}`)}
        {i < all.length - 1 && '\n'}
      </React.Fragment>
    ))}
  </>
);

const uid = () => Math.random().toString(36).slice(2, 9);
const inputCls =
  'w-full bg-stone-950 border border-stone-700 focus:border-amber-400 rounded-lg px-3 py-2 text-base sm:text-sm text-stone-100 focus:outline-none';

const StepForm: React.FC<{
  initial?: GuideStep;
  onSave: (title: string, tip: string) => void;
  onCancel?: () => void;
  submitLabel: string;
}> = ({ initial, onSave, onCancel, submitLabel }) => {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [tip, setTip] = useState(initial?.tip ?? '');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return;
        onSave(title.trim(), tip.trim());
        if (!initial) {
          setTitle('');
          setTip('');
        }
      }}
      className="space-y-2"
    >
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="O que fazer (ex.: Completar a história até o Void)" aria-label="Passo" className={inputCls} autoFocus={!!initial} />
      <textarea value={tip} onChange={(e) => setTip(e.target.value)} placeholder="Dica (opcional)" aria-label="Dica" rows={2} className={`${inputCls} resize-y`} />
      <div className="flex gap-2">
        <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 text-stone-950 font-bold text-sm px-3 py-2 hover:bg-amber-300 cursor-pointer">
          {initial ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-lg border border-stone-700 px-3 py-2 text-sm font-semibold text-stone-300 hover:bg-stone-800 cursor-pointer">
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
};

const GUIDE_LOOK: Record<string, { icon: LucideIcon; accent: string; glow: string }> = {
  iniciante: { icon: Sprout, accent: 'text-amber-300', glow: 'from-amber-400/25' },
  intermediario: { icon: Swords, accent: 'text-sky-300', glow: 'from-sky-400/25' },
  endgame: { icon: Crown, accent: 'text-violet-300', glow: 'from-violet-400/30' },
};
const lookFor = (id: string) => GUIDE_LOOK[id] ?? GUIDE_LOOK.iniciante;

const GuideCard: React.FC<{ guide: Guide; done: number; onOpen: () => void }> = ({ guide, done, onOpen }) => {
  const { icon: Icon, accent, glow } = lookFor(guide.id);
  const total = guide.steps.length;
  const pct = total ? (done / total) * 100 : 0;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Abrir ${guide.title} ${guide.highlight}`}
      className="group relative text-left aspect-[5/4] sm:aspect-[3/4] rounded-2xl overflow-hidden border border-stone-700/70 bg-stone-950 hover:border-amber-400/60 hover:-translate-y-1 transition-[transform,border-color] duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
    >
      {/* fundo: brilho de cor e ícone grande em marca d'água */}
      <span className={`absolute inset-0 bg-gradient-to-br ${glow} via-stone-950/40 to-stone-950`} />
      <span className="absolute -top-10 -right-12 w-56 h-56 rounded-full border border-stone-50/10" />
      <span className="absolute -top-2 -right-4 w-40 h-40 rounded-full border border-stone-50/5" />
      <Icon className={`absolute top-1/2 -translate-y-[70%] right-[-12%] w-[75%] h-auto ${accent} opacity-[0.08] group-hover:opacity-[0.14] transition-opacity`} strokeWidth={1} />

      <span className="relative flex h-full flex-col p-5">
        <span className="flex items-center justify-between">
          <span className={`w-8 h-8 rounded-full border border-current flex items-center justify-center ${accent}`}>
            <Icon className="w-4 h-4" />
          </span>
          <span className="text-[10px] font-bold tracking-[0.25em] text-stone-400">KOHARI</span>
        </span>

        <span className="mt-auto">
          <span
            className={`block font-display font-bold uppercase leading-[1.05] text-stone-50 whitespace-nowrap ${
              guide.title.length > 10 ? 'text-xl sm:text-[1.55rem] xl:text-[1.35rem] 2xl:text-[1.55rem]' : 'text-2xl sm:text-3xl xl:text-[1.6rem] 2xl:text-3xl'
            }`}
          >
            {guide.title}
          </span>
          <span className={`block font-display font-bold uppercase leading-[1.05] text-2xl sm:text-3xl xl:text-[1.6rem] 2xl:text-3xl ${accent}`}>{guide.highlight}</span>
          <span className="block mt-2 text-sm text-stone-400">{guide.subtitle}</span>
          <span className={`block mt-4 w-8 h-0.5 rounded-full bg-current ${accent}`} />
          <span className="mt-3 flex items-center justify-between text-[10px] font-bold tracking-[0.2em] text-stone-400 uppercase">
            <span>{guide.level}</span>
            <span className="font-mono tracking-normal text-xs text-stone-300">{total ? `${done}/${total}` : 'em breve'}</span>
          </span>
          <span className="block mt-1.5 h-1 rounded-full bg-stone-800 overflow-hidden">
            <span className="block h-full bg-amber-400 transition-[width] duration-300" style={{ width: `${pct}%` }} />
          </span>
        </span>
      </span>
    </button>
  );
};

export const EvolutionGuide: React.FC = () => {
  const [state, setState] = useState<GuideState>(load);
  const [openId, setOpenId] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const update = (next: GuideState) => {
    setState(next);
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...next, seenDefaults: ALL_DEFAULT_IDS }));
    } catch {
      /* sem armazenamento */
    }
  };

  const { guides, done } = state;
  const countDone = (g: Guide) => g.steps.filter((s) => done[s.id]).length;
  const guide = guides.find((g) => g.id === openId) ?? null;

  if (!guide) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-stone-50 leading-tight">Guia de Evolução</h2>
          <p className="text-sm text-stone-400 mt-0.5">Escolha um guia e marque cada passo quando completar.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5 max-w-5xl">
          {guides.map((g) => (
            <GuideCard key={g.id} guide={g} done={countDone(g)} onOpen={() => setOpenId(g.id)} />
          ))}
        </div>
      </div>
    );
  }

  const steps = guide.steps;
  const doneCount = countDone(guide);
  const pct = steps.length ? (doneCount / steps.length) * 100 : 0;
  const nextId = steps.find((s) => !done[s.id])?.id;
  const { accent } = lookFor(guide.id);

  const setSteps = (next: GuideStep[], nextDone = done) =>
    update({ guides: guides.map((g) => (g.id === guide.id ? { ...g, steps: next } : g)), done: nextDone });

  const toggle = (id: string) => {
    const d = { ...done };
    if (d[id]) delete d[id];
    else d[id] = new Date().toISOString();
    update({ ...state, done: d });
  };

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= steps.length) return;
    const next = [...steps];
    [next[i], next[j]] = [next[j], next[i]];
    setSteps(next);
  };

  const remove = (id: string) => {
    const d = { ...done };
    delete d[id];
    setSteps(
      steps.filter((s) => s.id !== id),
      d
    );
  };

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => {
          setOpenId(null);
          setEditMode(false);
          setEditingId(null);
        }}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-400 hover:text-amber-200 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Todos os guias
      </button>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-stone-500">{guide.level}</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-stone-50 leading-tight">
            {guide.title} <span className={accent}>{guide.highlight}</span>
          </h2>
          <p className="text-sm text-stone-400 mt-0.5">{guide.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditMode((v) => !v);
            setEditingId(null);
          }}
          aria-pressed={editMode}
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-900 px-3 py-2 text-sm font-semibold text-stone-200 hover:border-amber-400/60 cursor-pointer min-h-10"
        >
          {editMode ? <X className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
          {editMode ? 'Concluir edição' : 'Editar guia'}
        </button>
      </div>

      {steps.length > 0 && (
        <div className="rounded-2xl frame-gold bg-stone-900/80 p-4 sm:p-5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-semibold text-stone-300">Progresso</span>
            <span className="font-mono font-bold text-amber-200">
              {doneCount}/{steps.length} · {Math.round(pct)}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-stone-800 overflow-hidden mt-2">
            <div className="h-full bg-amber-400 transition-[width] duration-300" style={{ width: `${pct}%` }} />
          </div>
          {doneCount === steps.length && <p className="mt-2 text-sm font-semibold text-emerald-300">Guia completo!</p>}
        </div>
      )}

      {steps.length === 0 && !editMode && (
        <div className="rounded-2xl border border-dashed border-stone-700 p-6 text-center space-y-2">
          <p className="text-stone-300 font-semibold">Este guia ainda não tem passos.</p>
          <p className="text-sm text-stone-500">Clique em "Editar guia" para adicionar os passos na ordem.</p>
        </div>
      )}

      <ol className="space-y-2">
        {steps.map((s, i) => {
          const isDone = !!done[s.id];
          const isNext = s.id === nextId;
          if (editMode && editingId === s.id) {
            return (
              <li key={s.id} className="rounded-xl border border-amber-400/50 bg-stone-900/80 p-3">
                <StepForm
                  initial={s}
                  submitLabel="Salvar"
                  onCancel={() => setEditingId(null)}
                  onSave={(title, tip) => {
                    setSteps(steps.map((x) => (x.id === s.id ? { ...x, title, tip: tip || undefined } : x)));
                    setEditingId(null);
                  }}
                />
              </li>
            );
          }
          return (
            <li
              key={s.id}
              className={`flex items-start gap-3 rounded-xl border p-3 sm:p-4 transition-colors ${
                isNext && !editMode ? 'border-amber-400/60 bg-amber-400/5' : isDone ? 'border-stone-800/70 bg-stone-900/40' : 'border-stone-800 bg-stone-900/70'
              }`}
            >
              <span className={`mt-2.5 w-7 shrink-0 text-right font-mono text-sm font-bold ${isDone ? 'text-stone-600' : 'text-amber-300/80'}`}>{i + 1}.</span>
              <div className="flex-1 min-w-0">
                {(() => {
                  const open = editMode || !!expanded[s.id];
                  const title = (
                    <span className={`font-semibold leading-snug ${isDone ? 'text-stone-500 line-through decoration-stone-600' : 'text-stone-100'}`}>
                      {s.title}
                      {isNext && !editMode && (
                        <span className="ml-2 inline-flex items-center gap-1 rounded-md bg-amber-400/15 border border-amber-400/40 px-1.5 py-0.5 align-middle text-[10px] font-bold tracking-wider text-amber-300 no-underline">
                          <Sparkles className="w-3 h-3" />
                          PRÓXIMO
                        </span>
                      )}
                    </span>
                  );
                  return (
                    <>
                      {s.tip && !editMode ? (
                        <button
                          type="button"
                          onClick={() => setExpanded((e) => ({ ...e, [s.id]: !e[s.id] }))}
                          aria-expanded={open}
                          className="group flex w-full items-center justify-between gap-3 text-left cursor-pointer min-h-10"
                        >
                          {title}
                          <ChevronDown
                            className={`w-5 h-5 shrink-0 text-stone-500 group-hover:text-amber-300 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                          />
                        </button>
                      ) : (
                        <p className="min-h-10 flex items-center">{title}</p>
                      )}
                      {s.tip && open && (
                        <p
                          className={`mt-2 rounded-lg border-l-2 border-amber-400/50 bg-stone-950/50 px-3 py-2 text-sm leading-relaxed whitespace-pre-line ${
                            isDone ? 'text-stone-500' : 'text-stone-300'
                          }`}
                        >
                          <Linkified text={s.tip} />
                        </p>
                      )}
                    </>
                  );
                })()}
              </div>
              {editMode ? (
                <div className="flex shrink-0 gap-1">
                  {[
                    { icon: ArrowUp, label: 'Subir', on: () => move(i, -1), off: i === 0 },
                    { icon: ArrowDown, label: 'Descer', on: () => move(i, 1), off: i === steps.length - 1 },
                    { icon: Pencil, label: 'Editar', on: () => setEditingId(s.id), off: false },
                    { icon: Trash2, label: 'Excluir', on: () => remove(s.id), off: false },
                  ].map(({ icon: Icon, label, on, off }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={on}
                      disabled={off}
                      aria-label={`${label} passo ${i + 1}`}
                      className="w-9 h-9 flex items-center justify-center rounded-lg text-stone-400 hover:text-amber-200 hover:bg-stone-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Icon className="w-4 h-4" />
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isDone}
                  aria-label={`Passo ${i + 1}: ${s.title}`}
                  onClick={() => toggle(s.id)}
                  className={`shrink-0 w-10 h-10 inline-flex items-center justify-center rounded-lg border-2 cursor-pointer ${
                    isDone ? 'bg-emerald-400 border-emerald-300 text-stone-950' : 'border-stone-600 bg-stone-950/60 hover:border-emerald-400/70'
                  }`}
                >
                  {isDone && <Check className="w-5 h-5" strokeWidth={3} />}
                </button>
              )}
            </li>
          );
        })}
      </ol>

      {editMode && (
        <div className="rounded-xl border border-dashed border-stone-700 p-3 sm:p-4 space-y-2">
          <p className="text-sm font-semibold text-stone-200">Novo passo (entra no fim da lista)</p>
          <StepForm submitLabel="Adicionar passo" onSave={(title, tip) => setSteps([...steps, { id: `s-${uid()}`, title, tip: tip || undefined }])} />
        </div>
      )}
    </div>
  );
};
