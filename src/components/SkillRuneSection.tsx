import React, { useState, useMemo } from 'react';
import { GC_CHARACTERS } from '../data/gcCharacters';
import { CharacterSelector } from './CharacterSelector';
import { RuneCompletionSimulator } from './RuneCompletionSimulator';

export const SkillRuneSection: React.FC = () => {
  // Personagem selecionado (padrão 'dio')
  const [selectedCharId, setSelectedCharId] = useState<string>('dio');

  // Localizar personagem atual
  const currentChar = useMemo(() => {
    return GC_CHARACTERS.find((c) => c.id === selectedCharId) || GC_CHARACTERS[22]; // Dio é index 22
  }, [selectedCharId]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <img
          src="/assets/aistudio/image_de97ce87.png"
          alt=""
          className="w-14 h-14 sm:w-16 sm:h-16 object-contain rounded-2xl frame-gold bg-stone-900 p-1 shrink-0"
        />
        <div className="min-w-0">
          <h2 className="text-2xl sm:text-3xl font-bold text-stone-50 leading-tight">Runa de habilidade</h2>
          <p className="text-sm text-stone-400 mt-0.5">
            Escolha o personagem e descubra quantas tentativas leva para completar a runa.
          </p>
        </div>
      </div>

      {/* SELETOR OFICIAL DE PERSONAGENS */}
      <CharacterSelector
        selectedCharId={selectedCharId}
        onSelectChar={setSelectedCharId}
      />

      {/* SEÇÃO DO DIO: SIMULADOR DE CONCLUSÃO DA RUNA */}
      {selectedCharId === 'dio' && (
        <div className="max-w-4xl mx-auto w-full pt-2">
          <RuneCompletionSimulator charName={currentChar.name} charId={currentChar.id} />
        </div>
      )}

      {selectedCharId !== 'dio' && (
        <div className="max-w-xl mx-auto text-center rounded-2xl border border-dashed border-stone-700 bg-stone-900/50 px-6 py-10">
          <p className="font-display text-lg font-bold text-amber-200">{currentChar.name}: em breve</p>
          <p className="text-sm text-stone-400 mt-2">
            As habilidades de runa deste personagem ainda não foram cadastradas. Por enquanto, o simulador está
            disponível para o <strong className="text-stone-200">Dio</strong>.
          </p>
          <button
            onClick={() => setSelectedCharId('dio')}
            className="mt-5 inline-flex items-center rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-300 cursor-pointer min-h-11"
          >
            Ver o simulador do Dio
          </button>
        </div>
      )}
    </div>
  );
};

