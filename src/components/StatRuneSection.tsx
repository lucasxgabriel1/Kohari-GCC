import React, { useState } from 'react';
import { ChestGachaSimulator } from './ChestGachaSimulator';
import { RuneComparator } from './RuneComparator';
import { SummonProbabilityCalculator } from './SummonProbabilityCalculator';
import { EnhanceSimulator } from './EnhanceSimulator';
import { EnhanceProbabilityCalculator } from './EnhanceProbabilityCalculator';
import { RuneFusionCalculator } from './RuneFusionCalculator';
import { SubstatOptimizer } from './SubstatOptimizer';
import {
  Scale,
  Box,
  Percent,
  Hammer,
  TrendingUp,
  Combine,
  Target,
} from 'lucide-react';

export type StatSubTab =
  | 'compare'
  | 'chests'
  | 'summon'
  | 'enhanceSim'
  | 'enhanceCalc'
  | 'fusion'
  | 'substats';

export const StatRuneSection: React.FC = () => {
  const [subTab, setSubTab] = useState<StatSubTab>('compare');

  const subNavItems = [
    {
      id: 'compare' as StatSubTab,
      label: 'Comparar Runas',
      sublabel: 'Runa A contra runa B',
      icon: Scale,
    },
    {
      id: 'chests' as StatSubTab,
      label: 'Abrir Baús',
      sublabel: 'Simule 1x, 10x ou 100x',
      icon: Box,
    },
    {
      id: 'summon' as StatSubTab,
      label: 'Chance de Invocação',
      sublabel: 'Chance da runa exata',
      icon: Percent,
    },
    {
      id: 'enhanceSim' as StatSubTab,
      label: 'Simular Forja',
      sublabel: 'Forje de +0 a +9',
      icon: Hammer,
    },
    {
      id: 'enhanceCalc' as StatSubTab,
      label: 'Custo de Forja',
      sublabel: 'Pedras negras e GP',
      icon: TrendingUp,
    },
    {
      id: 'fusion' as StatSubTab,
      label: 'Fusão de Runas',
      sublabel: 'Suba o tier fundindo',
      icon: Combine,
    },
    {
      id: 'substats' as StatSubTab,
      label: 'Sub-atributos',
      sublabel: 'Chance de god-roll',
      icon: Target,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Cabeçalho da seção */}
      <div className="flex items-center gap-4">
        <img
          src="/assets/aistudio/image_32232280.png"
          alt=""
          className="w-14 h-14 sm:w-16 sm:h-16 object-contain rounded-2xl frame-gold bg-stone-900 p-1 shrink-0"
        />
        <div className="min-w-0">
          <h2 className="text-2xl sm:text-3xl font-bold text-stone-50 leading-tight">Runa de atributo</h2>
          <p className="text-sm text-stone-400 mt-0.5">
            Tier T1 a T5, raridade, formato e fortalecimento de +0 a +9.
          </p>
        </div>
      </div>

      {/* Submenu */}
      <nav
        aria-label="Ferramentas de runa de atributo"
        className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2"
      >
        {subNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = subTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setSubTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`text-left rounded-xl px-3 py-2.5 border cursor-pointer min-h-11 ${
                isActive
                  ? 'bg-stone-800 border-amber-400/60 shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]'
                  : 'bg-stone-900/60 border-stone-800 hover:border-stone-600 hover:bg-stone-900'
              }`}
            >
              <span className="flex items-center gap-2">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-amber-300' : 'text-stone-500'}`} />
                <span className={`text-[13px] font-bold leading-tight ${isActive ? 'text-amber-100' : 'text-stone-200'}`}>
                  {item.label}
                </span>
              </span>
              <span className="block text-[11px] text-stone-400 mt-1 leading-snug">{item.sublabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Renderização do componente ativo dentro de Runa de Atributo */}
      <div>
        {subTab === 'compare' && <RuneComparator />}
        {subTab === 'chests' && <ChestGachaSimulator />}
        {subTab === 'summon' && <SummonProbabilityCalculator />}
        {subTab === 'enhanceSim' && <EnhanceSimulator />}
        {subTab === 'enhanceCalc' && <EnhanceProbabilityCalculator />}
        {subTab === 'fusion' && <RuneFusionCalculator />}
        {subTab === 'substats' && <SubstatOptimizer />}
      </div>
    </div>
  );
};
