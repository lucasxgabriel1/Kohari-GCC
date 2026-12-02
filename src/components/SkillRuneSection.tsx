import { RuneIcon } from './RuneIcon';
import React, { useState, useMemo } from 'react';
import { GC_CHARACTERS } from '../data/gcCharacters';
import { CharacterSelector } from './CharacterSelector';
import { RuneCompletionSimulator } from './RuneCompletionSimulator';

export const SkillRuneSection: React.FC = () => {
  // Personagem selecionado (padrão 'dio')
  const [selectedCharId, setSelectedCharId] = useState<string>('dio');

  // Localizar personagem atual
  const currentChar = useMemo(() => {
    return GC_CHARACTERS.find((c) => c.id === selectedCharId) || GC_CHARACTERS[0];
  }, [selectedCharId]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl frame-gold bg-stone-900 p-1.5 shrink-0">
          <RuneIcon variant="skill" className="w-full h-full" />
        </div>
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

      <div className="max-w-4xl mx-auto w-full pt-2">
        <RuneCompletionSimulator charName={currentChar.name} charId={currentChar.id} />
      </div>
    </div>
  );
};

