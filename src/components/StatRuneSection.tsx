import React from 'react';
import { RuneIcon } from './RuneIcon';
import { RuneComparator } from './RuneComparator';

export const StatRuneSection: React.FC = () => (
  <div className="space-y-6">
    {/* Cabeçalho da seção */}
    <div className="flex items-center gap-4">
      <div className="w-14 h-14 sm:w-16 sm:h-16 shrink-0">
        <RuneIcon variant="stat" className="w-full h-full" />
      </div>
      <div className="min-w-0">
        <h2 className="text-2xl sm:text-3xl font-bold text-stone-50 leading-tight">Runa de atributo</h2>
        <p className="text-sm text-stone-400 mt-0.5">
          Compare duas runas: tier, raridade, formato e subatributos.
        </p>
      </div>
    </div>

    <RuneComparator />
  </div>
);
