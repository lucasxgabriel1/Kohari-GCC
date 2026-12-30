import React, { useState } from 'react';
import { BaseStatsPanel, DamageComparator, EquivalencePanel, BaseStats, loadBase, saveBase } from './DamageComparator';

export const NotesSection: React.FC = () => {
  const [base, setBase] = useState<BaseStats>(loadBase);
  const updateBase = (b: BaseStats) => {
    setBase(b);
    saveBase(b);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-stone-50 leading-tight">Anotações</h2>
        <p className="text-sm text-stone-400 mt-0.5">
          Sua base de status, equivalências e o comparador do que rende mais dano.
        </p>
      </div>

      <BaseStatsPanel base={base} onChange={updateBase} />

      <EquivalencePanel base={base} />

      <DamageComparator base={base} />
    </div>
  );
};
