import React, { useMemo } from 'react';
import { GC_CHARACTERS } from '../data/gcCharacters';
import { sounds } from '../utils/soundEffects';
import { Target } from 'lucide-react';

interface CharacterSelectorProps {
  selectedCharId: string;
  onSelectChar: (charId: string) => void;
  /** Personagens marcados com um ponto dourado (ex: com status registrado) */
  markedIds?: Set<string>;
  /** Texto da dica do ponto dourado */
  markedHint?: string;
}

export const CharacterSelector: React.FC<CharacterSelectorProps> = ({
  selectedCharId,
  onSelectChar,
  markedIds,
  markedHint,
}) => {
  const currentChar = useMemo(() => {
    return GC_CHARACTERS.find((c) => c.id === selectedCharId) || GC_CHARACTERS[22];
  }, [selectedCharId]);

  return (
    <div className="bg-stone-900/70 p-4 sm:p-5 rounded-2xl border border-stone-800 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-800/80 pb-3">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-amber-400" />
          <h2 className="text-base sm:text-lg font-black text-stone-100 tracking-tight">
            Personagem
          </h2>
        </div>
        <div className="text-xs text-stone-400 flex items-center gap-2">
          <span>Selecionado:</span>
          <span className="font-bold text-amber-300 px-2.5 py-0.5 rounded bg-amber-950/80 border border-amber-500/50">
            {currentChar.name}
          </span>
        </div>
      </div>

      {/* CONTAINER DA IMAGEM OFICIAL (2170x725px) COM OVERLAY INTERATIVO */}
      <div className="relative overflow-x-auto no-scrollbar rounded-xl bg-stone-950/70 border border-stone-800 p-2 sm:p-3 flex">
        <div
          className="relative select-none flex-shrink-0 w-full min-w-[640px] max-w-[1085px] mx-auto"
          style={{ aspectRatio: '2170 / 383' }}
        >
          {/* A imagem em alta definição */}
          <img
            src="/assets/aistudio/personagens_grade.png"
            alt="Seleção de personagens do Grand Chase"
            className="w-full h-full block pointer-events-none"
          />

          {/* Grid de 25 slots interativos sobrepostos exatamente sobre cada personagem */}
          {GC_CHARACTERS.map((char) => {
            const isSelected = char.id === selectedCharId;
            const slotWidthPct = 100 / 13; // 7.6923% por slot
            const slotHeightPct = 50; // 50% por linha

            const leftPct = char.col * slotWidthPct;
            const topPct = char.row * slotHeightPct;

            return (
              <button
                key={char.id}
                onClick={() => {
                  onSelectChar(char.id);
                  sounds.playClick();
                }}
                title={`${char.displayName || char.name}${markedIds?.has(char.id) && markedHint ? ` · ${markedHint}` : ''}`}
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  width: `${slotWidthPct}%`,
                  height: `${slotHeightPct}%`,
                }}
                className={`absolute z-10 transition-all cursor-pointer group p-1 ${
                  isSelected
                    ? 'ring-2 ring-amber-400 bg-amber-300/15 shadow-[0_0_18px_rgb(240_193_75/0.55)] rounded-lg'
                    : 'hover:bg-white/10 hover:ring-1 hover:ring-white/40 rounded-lg'
                }`}
              >
                {/* Cursor de seleção */}
                {isSelected && (
                  <div className="absolute -top-2 -right-1 z-20 pointer-events-none">
                    <div className="w-4 h-4 rounded-full bg-amber-400 border border-stone-950 shadow-md flex items-center justify-center text-[9px] font-black text-stone-950">
                      ✓
                    </div>
                  </div>
                )}
                {/* Marcação (ex: status registrado) */}
                {markedIds?.has(char.id) && !isSelected && (
                  <span
                    className="absolute bottom-1.5 right-1.5 z-20 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-stone-950 pointer-events-none"
                    aria-label={markedHint}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <p className="sm:hidden text-[11px] text-stone-400 text-center">Arraste para o lado para ver todos.</p>
    </div>
  );
};
