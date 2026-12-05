import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardPaste, ImagePlus, Loader2, Trash2, Users, AlertTriangle } from 'lucide-react';
import { CharacterSelector } from './CharacterSelector';
import { GC_CHARACTERS } from '../data/gcCharacters';
import { TRACKED_STATS, StatKey, readStatusFromImage } from '../utils/statusOcr';
import { CharacterStatusRecord, StatusRecords, loadStatusRecords, saveStatusRecords } from '../utils/statusStore';
import { formatNumberBR } from '../utils/runeMath';

const formatStat = (value: number | undefined, pct: boolean) =>
  value === undefined ? '—' : pct ? `${formatNumberBR(value, 2, 2)}%` : formatNumberBR(value, 0);

const isPct = (key: StatKey, rec?: CharacterStatusRecord) => {
  const def = TRACKED_STATS.find((d) => d.key === key)!;
  return def.isPercent === 'auto' ? rec?.units[key] ?? true : def.isPercent;
};

const formatDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

// "109,55" / "37.003" / "1097.42%" -> número
const parseInput = (text: string, pct: boolean): number | undefined => {
  const t = text.replace('%', '').trim();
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

export const StatusSection: React.FC = () => {
  const [records, setRecords] = useState<StatusRecords>(loadStatusRecords);
  const [selectedCharId, setSelectedCharId] = useState<string>(
    () => Object.keys(loadStatusRecords())[0] ?? GC_CHARACTERS[0].id
  );
  const [readState, setReadState] = useState<ReadState>({ kind: 'idle' });
  const [preview, setPreview] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [storageOk, setStorageOk] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  const currentChar = GC_CHARACTERS.find((c) => c.id === selectedCharId) ?? GC_CHARACTERS[0];
  const current = records[selectedCharId];
  const markedIds = useMemo(() => new Set(Object.keys(records)), [records]);

  const persist = useCallback((next: StatusRecords) => {
    setRecords(next);
    setStorageOk(saveStatusRecords(next));
  }, []);

  // Ao trocar de personagem, limpa a prévia e o estado da leitura
  useEffect(() => {
    setReadState({ kind: 'idle' });
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
  }, [selectedCharId]);

  const handleImage = useCallback(
    async (file: Blob) => {
      if (!file.type.startsWith('image/')) {
        setReadState({ kind: 'error', message: 'Esse arquivo não é uma imagem.' });
        return;
      }
      const charId = selectedCharId;
      setPreview((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(file);
      });
      setReadState({ kind: 'reading', progress: 0 });
      try {
        const { values, units } = await readStatusFromImage(file, (p) =>
          setReadState({ kind: 'reading', progress: p })
        );
        const found = TRACKED_STATS.filter((d) => values[d.key] !== undefined);
        if (found.length === 0) {
          setReadState({
            kind: 'error',
            message: 'Não encontrei nenhum dos status na imagem. Confira se a print mostra a janela de Status.',
          });
          return;
        }
        setRecords((prev) => {
          const old = prev[charId];
          const next: StatusRecords = {
            ...prev,
            [charId]: {
              // mantém o que não apareceu nesta print (ex: Dano pelas Costas fica mais abaixo na lista)
              values: { ...(old?.values ?? {}), ...values },
              units: { ...(old?.units ?? {}), ...units },
              updatedAt: new Date().toISOString(),
            },
          };
          setStorageOk(saveStatusRecords(next));
          return next;
        });
        setReadState({
          kind: 'done',
          missing: TRACKED_STATS.filter((d) => values[d.key] === undefined).map((d) => d.label),
        });
      } catch (err) {
        console.error(err);
        setReadState({ kind: 'error', message: 'Não consegui ler a imagem. Tente de novo ou digite os valores.' });
      }
    },
    [selectedCharId]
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
    const pct = isPct(key, current);
    const value = parseInput(text, pct);
    const base: CharacterStatusRecord = current ?? { values: {}, units: {}, updatedAt: new Date().toISOString() };
    const values = { ...base.values };
    if (value === undefined) delete values[key];
    else values[key] = value;
    const next = { ...records };
    if (Object.keys(values).length === 0) delete next[selectedCharId];
    else next[selectedCharId] = { ...base, values, updatedAt: new Date().toISOString() };
    persist(next);
  };

  const removeCurrent = () => {
    const next = { ...records };
    delete next[selectedCharId];
    persist(next);
    setReadState({ kind: 'idle' });
  };

  // Média entre os personagens com o status registrado
  const averages = useMemo(() => {
    const recs = Object.values(records);
    return TRACKED_STATS.map((def) => {
      const withValue = recs.filter((r) => r.values[def.key] !== undefined);
      const avg = withValue.length
        ? withValue.reduce((acc, r) => acc + (r.values[def.key] as number), 0) / withValue.length
        : undefined;
      const pct =
        def.isPercent === 'auto'
          ? withValue.filter((r) => r.units[def.key] !== false).length >= withValue.length / 2
          : def.isPercent;
      return { def, avg, count: withValue.length, pct };
    });
  }, [records]);

  const registeredCount = Object.keys(records).length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-stone-50 leading-tight">Status dos personagens</h2>
        <p className="text-sm text-stone-400 mt-0.5">
          Escolha um personagem e cole a print da janela de Status do jogo. O ponto dourado marca quem já tem status.
        </p>
      </div>

      <CharacterSelector
        selectedCharId={selectedCharId}
        onSelectChar={setSelectedCharId}
        markedIds={markedIds}
        markedHint="status registrado"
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
          <p className="text-sm text-stone-400">Cole a print de pelo menos um personagem para ver a média.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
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
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-bold text-amber-200">{currentChar.name}</h3>
            <p className="text-xs text-stone-400 mt-0.5">
              {current ? `Atualizado em ${formatDate(current.updatedAt)}` : 'Sem status registrado'}
            </p>
          </div>
          {current && (
            <button
              type="button"
              onClick={removeCurrent}
              className="inline-flex items-center gap-1.5 text-xs text-stone-400 hover:text-rose-300 px-2.5 py-2 rounded-lg hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Apagar
            </button>
          )}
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
            className={`relative min-h-48 rounded-xl border-2 border-dashed flex flex-col items-center justify-center text-center p-4 cursor-pointer overflow-hidden ${
              dragOver ? 'border-amber-400 bg-amber-400/10' : 'border-stone-700 bg-stone-950/60 hover:border-amber-400/60'
            }`}
          >
            {preview ? (
              <img src={preview} alt="Print enviada" className="absolute inset-0 w-full h-full object-contain opacity-25" />
            ) : null}
            <div className={`relative space-y-2 ${preview ? 'bg-stone-950/80 backdrop-blur-sm rounded-xl px-4 py-3' : ''}`}>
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
                    {preview ? 'Cole outra print para atualizar' : 'Cole a print aqui'}
                  </p>
                  <p className="text-xs text-stone-400">
                    <kbd className="px-1.5 py-0.5 rounded bg-stone-800 border border-stone-700 font-mono text-[11px]">Ctrl</kbd>{' '}
                    +{' '}
                    <kbd className="px-1.5 py-0.5 rounded bg-stone-800 border border-stone-700 font-mono text-[11px]">V</kbd>
                    , arraste a imagem ou clique para escolher o arquivo
                  </p>
                </>
              )}
            </div>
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

          {/* Status do personagem */}
          <div className="space-y-2">
            <dl className="rounded-xl bg-stone-950/60 border border-stone-800 divide-y divide-stone-800/80">
              {TRACKED_STATS.map((def) => {
                const pct = isPct(def.key, current);
                const value = current?.values[def.key];
                return (
                  <div key={def.key} className="flex items-center justify-between gap-3 px-3 py-2">
                    <dt className="text-sm text-stone-300 min-w-0">{def.label}</dt>
                    <dd className="flex items-center gap-1">
                      <input
                        key={`${selectedCharId}-${def.key}-${value ?? 'vazio'}`}
                        defaultValue={value === undefined ? '' : formatStat(value, pct).replace('%', '')}
                        onBlur={(e) => {
                          const v = parseInput(e.target.value, pct);
                          if (v !== value) editValue(def.key, e.target.value);
                        }}
                        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                        inputMode="decimal"
                        placeholder="—"
                        aria-label={def.label}
                        className="w-28 bg-transparent border border-transparent hover:border-stone-700 focus:border-amber-400 rounded-md pl-2 pr-0.5 py-1 text-right font-mono font-bold text-stone-50 text-base sm:text-sm focus:outline-none"
                      />
                      <span className="w-3 text-sm font-mono text-stone-400">{pct ? '%' : ''}</span>
                    </dd>
                  </div>
                );
              })}
            </dl>
            <p className="text-[11px] text-stone-500">Os valores podem ser corrigidos clicando neles.</p>

            {readState.kind === 'done' && readState.missing.length > 0 && (
              <p className="text-xs text-sky-300 flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                Não apareceu{readState.missing.length > 1 ? 'ram' : ''} na print: {readState.missing.join(', ')}.
                {readState.missing.includes('Dano pelas Costas') &&
                  ' Ele fica mais abaixo na lista: role a janela de Status no jogo e cole outra print.'}
              </p>
            )}
            {readState.kind === 'done' && readState.missing.length === 0 && (
              <p className="text-xs text-emerald-300">Todos os status foram lidos e salvos.</p>
            )}
            {readState.kind === 'error' && (
              <p className="text-xs text-rose-300 flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                {readState.message}
              </p>
            )}
            {!storageOk && (
              <p className="text-xs text-amber-300">
                Este navegador não deixou salvar: os status somem ao fechar a página.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
