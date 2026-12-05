import React from 'react';
import { Swords, Camera } from 'lucide-react';
import { CHARACTER_STATUS, StatusEntry } from '../data/characterStatus';

// "109.55%" -> "109,55%" (vírgula decimal)
const toBR = (value: string) => value.replace('.', ',');

const formatDate = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

const StatusColumn: React.FC<{ entries: StatusEntry[] }> = ({ entries }) => (
  <dl className="divide-y divide-stone-800/80">
    {entries.map((e) => (
      <div key={e.name} className="flex items-baseline justify-between gap-4 px-4 py-2.5">
        <dt className="text-sm text-stone-300 min-w-0">{e.name}</dt>
        <dd className="text-sm font-mono font-bold text-stone-50 whitespace-nowrap">{toBR(e.value)}</dd>
      </div>
    ))}
  </dl>
);

export const StatusSection: React.FC = () => {
  const s = CHARACTER_STATUS;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-stone-50 leading-tight">Status do personagem</h2>
          <p className="text-sm text-stone-400 mt-0.5">
            {s.character ? `${s.character} · ` : ''}Modo {s.mode} · atualizado em {formatDate(s.updatedAt)}
          </p>
        </div>
      </div>

      {/* Ataque Total */}
      <div className="rounded-2xl frame-gold bg-gradient-to-br from-stone-800 to-stone-900 px-5 py-5 sm:px-7 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-11 h-11 shrink-0 rounded-xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center">
            <Swords className="w-5 h-5 text-amber-300" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-amber-200/80">Ataque Total</p>
            <p className="font-mono font-bold text-amber-200 text-[clamp(1.75rem,6vw,2.75rem)] leading-none mt-1">
              {s.totalAttack.toLocaleString('pt-BR')}
            </p>
          </div>
        </div>
        <span className="font-display font-black text-3xl sm:text-4xl text-transparent bg-clip-text bg-gradient-to-b from-amber-200 to-amber-500 shrink-0">
          {s.rank}
        </span>
      </div>

      {/* Atributos */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-stone-900/70 border border-stone-800 overflow-hidden">
          <StatusColumn entries={s.left} />
        </div>
        <div className="rounded-2xl bg-stone-900/70 border border-stone-800 overflow-hidden">
          <StatusColumn entries={s.right} />
        </div>
      </div>

      <p className="flex items-start gap-2 text-xs text-stone-400">
        <Camera className="w-4 h-4 shrink-0 mt-px" />
        Para atualizar, mande uma print da janela de Status do jogo no chat com o Claude.
      </p>
    </div>
  );
};
