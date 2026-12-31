import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardPaste, ImagePlus, Loader2, Trash2, Users, AlertTriangle, BarChart3, Gem, Swords } from 'lucide-react';
import { CharacterSelector } from './CharacterSelector';
import { GC_CHARACTERS } from '../data/gcCharacters';
import {
  TRACKED_STATS,
  RUNE_STATS,
  StatDef,
  StatKey,
  StatUnits,
  StatValues,
  readStatusFromImage,
  readRunesFromImage,
  makeThumbnail,
} from '../utils/statusOcr';
import {
  CharacterRecord,
  CharacterRecords,
  PrintRecord,
  RunesRecord,
  hasAnyData,
  loadCharacterRecords,
  saveCharacterRecords,
} from '../utils/statusStore';
import { formatNumberBR } from '../utils/runeMath';

type View = 'status' | 'runes';

const formatStat = (value: number | undefined, pct: boolean) =>
  value === undefined ? '—' : pct ? `${formatNumberBR(value, 2, 2)}%` : formatNumberBR(value, 0);

const isPct = (def: StatDef, units?: StatUnits) =>
  def.isPercent === 'auto' ? units?.[def.key] ?? true : def.isPercent;

const formatDate = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

// "109,55" / "37.003" / "1097.42%" -> número
const parseInput = (text: string, pct: boolean): number | undefined => {
  const t = text.replace('%', '').replace('+', '').trim();
  if (!t) return undefined;
  let n: number;
  if (t.includes(',')) n = Number(t.replace(/\./g, '').replace(',', '.'));
  else if (!pct && /^\d{1,3}(\.\d{3})+$/.test(t)) n = Number(t.replace(/\./g, ''));
  else n = Number(t);
  return Number.isFinite(n) ? n : undefined;
};

type ReadState =
  | { kind: 'idle' }
  | { kind: 'reading'; progress: number }
  | { kind: 'done'; missing: string[] }
  | { kind: 'error'; message: string };

const VIEW_INFO: Record<View, { label: string; icon: typeof BarChart3; stats: StatDef[]; pasteHint: string }> = {
  status: { label: 'Status', icon: BarChart3, stats: TRACKED_STATS, pasteHint: 'a print da janela de Status' },
  runes: { label: 'Runas', icon: Gem, stats: RUNE_STATS, pasteHint: 'a print da tela de runas' },
};

// Status que toda print de runas mostra; os outros ficam mais abaixo na tabela
const RUNE_MAIN: StatKey[] = ['ataqueTotal', 'ataque', 'ataqueEspecial', 'chanceCritico', 'danoCritico'];

/** Lista de valores, editável (clicar corrige) */
const StatList: React.FC<{
  stats: StatDef[];
  rec?: PrintRecord;
  charId: string;
  view: View;
  onEdit: (key: StatKey, text: string) => void;
}> = ({ stats, rec, charId, view, onEdit }) => (
  <dl className="rounded-xl bg-stone-950/60 border border-stone-800 divide-y divide-stone-800/80">
    {stats.map((def) => {
      const pct = isPct(def, rec?.units);
      const value = rec?.values[def.key];
      return (
        <div key={def.key} className="flex items-center justify-between gap-3 px-3 py-2">
          <dt className="text-sm text-stone-300 min-w-0">{def.label}</dt>
          <dd className="flex items-center gap-1">
            <input
              key={`${charId}-${view}-${def.key}-${value ?? 'vazio'}`}
              defaultValue={value === undefined ? '' : `${view === 'runes' ? '+' : ''}${formatStat(value, pct).replace('%', '')}`}
              onBlur={(e) => {
                const v = parseInput(e.target.value, pct);
                if (v !== value) onEdit(def.key, e.target.value);
              }}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              inputMode="decimal"
              placeholder="—"
              aria-label={def.label}
              className={`w-28 bg-transparent border border-transparent hover:border-stone-700 focus:border-amber-400 rounded-md pl-2 pr-0.5 py-1 text-right font-mono font-bold text-base sm:text-sm focus:outline-none ${
                view === 'runes' ? 'text-emerald-200' : 'text-stone-50'
              }`}
            />
            <span className="w-3 text-sm font-mono text-stone-400">{pct ? '%' : ''}</span>
          </dd>
        </div>
      );
    })}
  </dl>
);

export const StatusSection: React.FC = () => {
  const [records, setRecords] = useState<CharacterRecords>(loadCharacterRecords);
  const recordsRef = useRef(records);
  recordsRef.current = records;

  const [selectedCharId, setSelectedCharId] = useState<string>(
    () => Object.keys(recordsRef.current)[0] ?? GC_CHARACTERS[0].id
  );
  const [view, setView] = useState<View>('status');
  const [readState, setReadState] = useState<ReadState>({ kind: 'idle' });
  const [preview, setPreview] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [storageMsg, setStorageMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const currentChar = GC_CHARACTERS.find((c) => c.id === selectedCharId) ?? GC_CHARACTERS[0];
  const current: CharacterRecord | undefined = records[selectedCharId];
  const markedIds = useMemo(
    () => new Set(Object.entries(records).filter(([, r]) => hasAnyData(r)).map(([id]) => id)),
    [records]
  );

  /** Grava; se faltar espaço por causa das miniaturas, tenta de novo sem a miniatura deste personagem */
  const commit = useCallback((next: CharacterRecords, charId?: string) => {
    let toSave = next;
    let msg: string | null = null;
    if (!saveCharacterRecords(next)) {
      const rec = charId ? next[charId] : undefined;
      if (charId && rec?.runes?.thumb) {
        toSave = { ...next, [charId]: { ...rec, runes: { ...rec.runes, thumb: undefined } } };
        msg = saveCharacterRecords(toSave)
          ? 'O navegador ficou sem espaço para guardar a imagem das runas. Os números foram salvos.'
          : 'Este navegador não deixou salvar: os dados somem ao fechar a página.';
      } else {
        msg = 'Este navegador não deixou salvar: os dados somem ao fechar a página.';
      }
    }
    recordsRef.current = toSave;
    setRecords(toSave);
    setStorageMsg(msg);
  }, []);

  // Ao trocar de personagem ou de aba, limpa a prévia e o estado da leitura
  useEffect(() => {
    setReadState({ kind: 'idle' });
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
  }, [selectedCharId, view]);

  const handleImage = useCallback(
    async (file: Blob) => {
      if (!file.type.startsWith('image/')) {
        setReadState({ kind: 'error', message: 'Esse arquivo não é uma imagem.' });
        return;
      }
      const charId = selectedCharId;
      const mode = view;
      setPreview((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(file);
      });
      setReadState({ kind: 'reading', progress: 0 });
      const onProgress = (p: number) => setReadState({ kind: 'reading', progress: p });
      const now = new Date().toISOString();

      try {
        if (mode === 'status') {
          const { values, units } = await readStatusFromImage(file, onProgress);
          const { ataqueTotal, ...shown } = values;
          if (Object.keys(shown).length === 0 && ataqueTotal === undefined) {
            setReadState({
              kind: 'error',
              message: 'Não encontrei nenhum status na imagem. Confira se a print mostra a janela de Status.',
            });
            return;
          }
          const all = recordsRef.current;
          const old = all[charId] ?? {};
          commit(
            {
              ...all,
              [charId]: {
                ...old,
                status: {
                  // mantém o que não apareceu nesta print (ex: Dano pelas Costas fica mais abaixo na lista)
                  values: { ...(old.status?.values ?? {}), ...shown },
                  units: { ...(old.status?.units ?? {}), ...units },
                  updatedAt: now,
                },
                total: ataqueTotal !== undefined ? { value: ataqueTotal, updatedAt: now } : old.total,
              },
            },
            charId
          );
          setReadState({
            kind: 'done',
            missing: TRACKED_STATS.filter((d) => (shown as StatValues)[d.key] === undefined).map((d) => d.label),
          });
        } else {
          const [{ runes, characterTotal }, thumb] = await Promise.all([
            readRunesFromImage(file, onProgress),
            makeThumbnail(file).catch(() => undefined),
          ]);
          if (Object.keys(runes.values).length === 0) {
            setReadState({
              kind: 'error',
              message:
                'Não encontrei a coluna "Atributos de Runas" na imagem. A print precisa mostrar a tabela de Status embaixo das runas.',
            });
            return;
          }
          const all = recordsRef.current;
          const old = all[charId] ?? {};
          // uma print nova das runas substitui a anterior (as runas podem ter mudado)
          const runesRec: RunesRecord = { values: runes.values, units: runes.units, updatedAt: now, thumb };
          commit(
            {
              ...all,
              [charId]: {
                ...old,
                runes: runesRec,
                total: characterTotal !== undefined ? { value: characterTotal, updatedAt: now } : old.total,
              },
            },
            charId
          );
          setReadState({
            kind: 'done',
            missing: RUNE_STATS.filter((d) => RUNE_MAIN.includes(d.key) && runes.values[d.key] === undefined).map(
              (d) => d.label
            ),
          });
        }
      } catch (err) {
        console.error(err);
        setReadState({ kind: 'error', message: 'Não consegui ler a imagem. Tente de novo ou digite os valores.' });
      }
    },
    [selectedCharId, view, commit]
  );

  // Ctrl+V em qualquer lugar da aba
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith('image/'));
      const file = item?.getAsFile();
      if (file) {
        e.preventDefault();
        handleImage(file);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleImage]);

  const editValue = (key: StatKey, text: string) => {
    const def = VIEW_INFO[view].stats.find((d) => d.key === key)!;
    const all = recordsRef.current;
    const old = all[selectedCharId] ?? {};
    const base: PrintRecord = (view === 'status' ? old.status : old.runes) ?? {
      values: {},
      units: {},
      updatedAt: new Date().toISOString(),
    };
    const value = parseInput(text, isPct(def, base.units));
    const values = { ...base.values };
    if (value === undefined) delete values[key];
    else values[key] = value;
    const updated = { ...base, values, updatedAt: new Date().toISOString() };
    const rec: CharacterRecord = view === 'status' ? { ...old, status: updated } : { ...old, runes: updated };
    commit({ ...all, [selectedCharId]: rec }, selectedCharId);
  };

  const removeCurrentView = () => {
    const all = recordsRef.current;
    const old = all[selectedCharId];
    if (!old) return;
    const rec: CharacterRecord = { ...old };
    if (view === 'status') delete rec.status;
    else delete rec.runes;
    const next = { ...all };
    if (!rec.status && !rec.runes) delete next[selectedCharId];
    else next[selectedCharId] = rec;
    commit(next);
    setReadState({ kind: 'idle' });
  };

  // Média dos status entre os personagens registrados
  const statusRecs = useMemo(
    () =>
      Object.values(records)
        .map((r) => r.status)
        .filter((s): s is PrintRecord => !!s && Object.keys(s.values).length > 0),
    [records]
  );
  const averages = useMemo(
    () =>
      TRACKED_STATS.map((def) => {
        const withValue = statusRecs.filter((r) => r.values[def.key] !== undefined);
        const avg = withValue.length
          ? withValue.reduce((acc, r) => acc + (r.values[def.key] as number), 0) / withValue.length
          : undefined;
        const pct =
          def.isPercent === 'auto'
            ? withValue.filter((r) => r.units[def.key] !== false).length >= withValue.length / 2
            : def.isPercent;
        return { def, avg, count: withValue.length, pct };
      }),
    [statusRecs]
  );
  const registeredCount = statusRecs.length;

  const viewRec: PrintRecord | undefined = view === 'status' ? current?.status : current?.runes;
  const savedThumb = view === 'runes' ? current?.runes?.thumb : undefined;
  const showingSaved = !!savedThumb && !preview && readState.kind !== 'reading';
  const shownImage = preview ?? savedThumb ?? null;
  const missing = readState.kind === 'done' ? readState.missing : [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-stone-50 leading-tight">Status dos personagens</h2>
        <p className="text-sm text-stone-400 mt-0.5">
          Escolha um personagem e cole as prints do jogo. O ponto dourado marca quem já tem dados.
        </p>
      </div>

      <CharacterSelector
        selectedCharId={selectedCharId}
        onSelectChar={setSelectedCharId}
        markedIds={markedIds}
        markedHint="dados registrados"
      />

      {/* Média */}
      <section className="rounded-2xl bg-stone-900/70 border border-stone-800 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-stone-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-300" />
            Média dos personagens
          </h3>
          <span className="text-xs text-stone-400">
            {registeredCount === 0
              ? 'nenhum registrado'
              : `${registeredCount} ${registeredCount === 1 ? 'personagem' : 'personagens'}`}
          </span>
        </div>
        {registeredCount === 0 ? (
          <p className="text-sm text-stone-400">
            Cole a print de Status de pelo menos um personagem para ver a média.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {averages.map(({ def, avg, count, pct }) => (
              <div key={def.key} className="rounded-xl bg-stone-950/70 border border-stone-800 px-3 py-3">
                <p className="text-xs text-stone-400">{def.label}</p>
                <p className="font-mono font-bold text-lg text-amber-200 mt-1 whitespace-nowrap">
                  {formatStat(avg, pct)}
                </p>
                {count > 0 && count < registeredCount && (
                  <p className="text-[11px] text-stone-500 mt-0.5">
                    de {count} {count === 1 ? 'personagem' : 'personagens'}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Personagem selecionado */}
      <section className="rounded-2xl frame-gold bg-stone-900/80 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-bold text-amber-200">{currentChar.name}</h3>
            <p className="text-xs text-stone-400 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              {current?.total && (
                <span className="inline-flex items-center gap-1 text-stone-300">
                  <Swords className="w-3.5 h-3.5 text-amber-300" />
                  Ataque Total{' '}
                  <strong className="font-mono text-amber-200">{current.total.value.toLocaleString('pt-BR')}</strong>
                </span>
              )}
              <span>
                {viewRec
                  ? `${view === 'status' ? 'Status atualizado' : 'Runas atualizadas'} em ${formatDate(viewRec.updatedAt)}`
                  : view === 'status'
                  ? 'Sem status registrado'
                  : 'Sem runas registradas'}
              </span>
            </p>
          </div>

          {/* Abas Status / Runas */}
          <div
            role="tablist"
            aria-label="O que registrar"
            className="flex gap-1 p-1 rounded-xl bg-stone-950/70 border border-stone-800"
          >
            {(Object.keys(VIEW_INFO) as View[]).map((v) => {
              const Icon = VIEW_INFO[v].icon;
              const active = view === v;
              return (
                <button
                  key={v}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setView(v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-bold cursor-pointer min-h-10 ${
                    active
                      ? 'bg-stone-800 text-amber-200 shadow-[inset_0_0_0_1px_rgb(240_193_75/0.45)]'
                      : 'text-stone-400 hover:text-stone-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {VIEW_INFO[v].label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-4">
          {/* Área para colar a print */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileRef.current?.click()}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleImage(file);
            }}
            aria-label={`Colar ${VIEW_INFO[view].pasteHint}`}
            className={`relative min-h-56 rounded-xl border-2 border-dashed flex flex-col items-center justify-center text-center p-4 cursor-pointer overflow-hidden ${
              dragOver
                ? 'border-amber-400 bg-amber-400/10'
                : 'border-stone-700 bg-stone-950/60 hover:border-amber-400/60'
            }`}
          >
            {shownImage && (
              <img
                src={shownImage}
                alt={view === 'runes' ? `Runas de ${currentChar.name}` : 'Print enviada'}
                className={`absolute inset-0 w-full h-full object-contain ${showingSaved ? 'opacity-100' : 'opacity-25'}`}
              />
            )}

            {showingSaved ? (
              <span className="absolute bottom-2 left-2 right-2 rounded-lg bg-stone-950/85 backdrop-blur-sm px-3 py-1.5 text-xs text-stone-200 flex items-center justify-center gap-1.5">
                <ClipboardPaste className="w-3.5 h-3.5 text-amber-300" />
                Cole outra print das runas para atualizar
              </span>
            ) : (
              <div
                className={`relative space-y-2 ${
                  shownImage ? 'bg-stone-950/80 backdrop-blur-sm rounded-xl px-4 py-3' : ''
                }`}
              >
                {readState.kind === 'reading' ? (
                  <>
                    <Loader2 className="w-7 h-7 text-amber-300 mx-auto animate-spin" />
                    <p className="text-sm font-semibold text-stone-100">Lendo a print…</p>
                    <div className="w-40 h-1.5 rounded-full bg-stone-800 mx-auto overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-all"
                        style={{ width: `${Math.round(readState.progress * 100)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-stone-400">Na primeira vez demora alguns segundos a mais.</p>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-center gap-2 text-amber-300">
                      <ClipboardPaste className="w-6 h-6" />
                      <ImagePlus className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-semibold text-stone-100">
                      {preview ? 'Cole outra print para atualizar' : `Cole ${VIEW_INFO[view].pasteHint}`}
                    </p>
                    <p className="text-xs text-stone-400">
                      <kbd className="px-1.5 py-0.5 rounded bg-stone-800 border border-stone-700 font-mono text-[11px]">
                        Ctrl
                      </kbd>{' '}
                      +{' '}
                      <kbd className="px-1.5 py-0.5 rounded bg-stone-800 border border-stone-700 font-mono text-[11px]">
                        V
                      </kbd>
                      , arraste a imagem ou clique para escolher o arquivo
                    </p>
                    {view === 'runes' && !preview && (
                      <p className="text-[11px] text-stone-500">
                        A print precisa mostrar a tabela de Status com a coluna "Atributos de Runas".
                      </p>
                    )}
                  </>
                )}
              </div>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImage(file);
                e.target.value = '';
              }}
            />
          </div>

          {/* Valores */}
          <div className="space-y-2">
            {view === 'runes' && (
              <p className="text-xs text-stone-400">
                Quanto as runas somam em cada status (coluna "Atributos de Runas"):
              </p>
            )}
            <StatList stats={VIEW_INFO[view].stats} rec={viewRec} charId={selectedCharId} view={view} onEdit={editValue} />
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-stone-500">Os valores podem ser corrigidos clicando neles.</p>
              {viewRec && (
                <button
                  type="button"
                  onClick={removeCurrentView}
                  className="inline-flex items-center gap-1.5 text-xs text-stone-400 hover:text-rose-300 px-2 py-1.5 rounded-lg hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Apagar {view === 'status' ? 'status' : 'runas'}
                </button>
              )}
            </div>

            {readState.kind === 'done' && missing.length > 0 && (
              <p className="text-xs text-sky-300 flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                Não apareceu{missing.length > 1 ? 'ram' : ''} na print: {missing.join(', ')}.
                {missing.includes('Dano pelas Costas') &&
                  ' Ele fica mais abaixo na lista: role a janela de Status no jogo e cole outra print.'}
              </p>
            )}
            {readState.kind === 'done' && missing.length === 0 && (
              <p className="text-xs text-emerald-300">Leitura concluída e salva. Confira os números com a print.</p>
            )}
            {readState.kind === 'error' && (
              <p className="text-xs text-rose-300 flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                {readState.message}
              </p>
            )}
            {storageMsg && <p className="text-xs text-amber-300">{storageMsg}</p>}
          </div>
        </div>
      </section>
    </div>
  );
};
