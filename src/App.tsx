import React, { useEffect, useState } from 'react';
import { SkillRuneSection } from './components/SkillRuneSection';
import { StatRuneSection } from './components/StatRuneSection';
import { GuidesSection } from './components/GuidesSection';
import { StatusSection } from './components/StatusSection';
import { BookOpen, BarChart3 } from 'lucide-react';
import { RuneIcon } from './components/RuneIcon';

export type MainRuneSlot = 'skill' | 'stat' | 'status' | 'guides';

const SLOTS: {
  id: MainRuneSlot;
  label: string;
  short: string;
  hint: string;
  icon?: 'skill' | 'stat';
}[] = [
  {
    id: 'skill',
    label: 'Runa de habilidade',
    short: 'Habilidade',
    hint: 'Chance de completar a runa',
    icon: 'skill',
  },
  {
    id: 'stat',
    label: 'Runa de atributo',
    short: 'Atributo',
    hint: 'Comparar runas e subatributos',
    icon: 'stat',
  },
  {
    id: 'status',
    label: 'Status',
    short: 'Status',
    hint: 'Status atual do personagem',
  },
  {
    id: 'guides',
    label: 'Guias',
    short: 'Guias',
    hint: 'Runas recomendadas por classe',
  },
];

const readSlotFromHash = (): MainRuneSlot => {
  const h = typeof window !== 'undefined' ? window.location.hash.replace('#', '') : '';
  return h === 'stat' || h === 'guides' || h === 'skill' || h === 'status' ? h : 'skill';
};

export default function App() {
  const [selectedSlot, setSelectedSlot] = useState<MainRuneSlot>(readSlotFromHash);

  // Mantém a aba no endereço (#skill, #stat, #guides) para poder compartilhar o link
  useEffect(() => {
    const onHash = () => setSelectedSlot(readSlotFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const selectSlot = (id: MainRuneSlot) => {
    setSelectedSlot(id);
    try {
      history.replaceState(null, '', `#${id}`);
    } catch {
      /* ambiente sem history (ex: iframe restrito) */
    }
  };

  return (
    <div className="min-h-screen text-stone-100 flex flex-col font-sans">
      <header className="sticky top-0 z-30 border-b border-amber-400/15 bg-stone-950/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-8">
          {/* Marca */}
          <div className="flex items-center gap-3 shrink-0">
            <svg viewBox="0 0 64 64" className="w-10 h-10 shrink-0" aria-hidden="true">
              <defs>
                <linearGradient id="brandGold" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#fbe7a8" />
                  <stop offset="1" stopColor="#b8841c" />
                </linearGradient>
              </defs>
              <path d="M32 3 58 18v28L32 61 6 46V18z" fill="#111930" stroke="url(#brandGold)" strokeWidth="3" />
              <path d="M32 11 51 22v20L32 53 13 42V22z" fill="none" stroke="#f0c14b" strokeOpacity=".25" strokeWidth="1.5" />
              <path
                d="M27 19v26M27 19l11 7.5M27 31l11 7.5"
                stroke="url(#brandGold)"
                strokeWidth="3.5"
                fill="none"
                strokeLinecap="round"
              />
            </svg>
            <div className="leading-tight">
              <h1 className="text-lg sm:text-xl font-bold text-amber-200">Calculadora de Runas</h1>
              <p className="text-[11px] uppercase tracking-[0.18em] text-stone-400 font-semibold">
                Grand Chase Classic
              </p>
            </div>
          </div>

          {/* Navegação principal */}
          <nav
            aria-label="Seções"
            className="grid grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-stone-900/80 border border-stone-800 lg:ml-auto w-full lg:w-auto"
          >
            {SLOTS.map((slot) => {
              const active = selectedSlot === slot.id;
              return (
                <button
                  key={slot.id}
                  onClick={() => selectSlot(slot.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`group flex items-center gap-2.5 rounded-xl px-1 sm:px-3.5 py-2 text-center sm:text-left justify-center sm:justify-start cursor-pointer min-h-11 ${
                    active
                      ? 'bg-gradient-to-b from-stone-700 to-stone-800 text-amber-200 shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_0_0_1px_rgb(240_193_75/0.45)]'
                      : 'text-stone-400 hover:text-stone-100 hover:bg-stone-800/70'
                  }`}
                >
                  <span
                    className={`hidden sm:flex w-9 h-9 shrink-0 items-center justify-center rounded-lg overflow-hidden ${
                      slot.icon
                        ? active
                          ? 'ring-2 ring-amber-400/80'
                          : 'opacity-80 group-hover:opacity-100'
                        : `border ${active ? 'border-amber-400/70 bg-stone-950' : 'border-stone-700 bg-stone-950/60'}`
                    }`}
                  >
                    {slot.icon ? (
                      <RuneIcon variant={slot.icon} className="w-full h-full" />
                    ) : (
                      slot.id === 'status' ? (
                        <BarChart3 className={`w-4 h-4 ${active ? 'text-amber-300' : 'text-stone-400'}`} />
                      ) : (
                        <BookOpen className={`w-4 h-4 ${active ? 'text-amber-300' : 'text-stone-400'}`} />
                      )
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs sm:text-sm font-bold truncate">
                      <span className="sm:hidden">{slot.short}</span>
                      <span className="hidden sm:inline">{slot.label}</span>
                    </span>
                    <span className="hidden xl:block text-[11px] text-stone-400 truncate">{slot.hint}</span>
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {selectedSlot === 'skill' ? (
          <SkillRuneSection />
        ) : selectedSlot === 'stat' ? (
          <StatRuneSection />
        ) : selectedSlot === 'status' ? (
          <StatusSection />
        ) : (
          <GuidesSection />
        )}
      </main>

      <footer className="border-t border-stone-800/80 bg-stone-950/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-400">
          <p>
            <span className="font-display font-bold text-stone-300">Kohari</span> · Calculadora de Runas para Grand
            Chase Classic
          </p>
          <p>Projeto de fã, sem vínculo com a KOG Games.</p>
        </div>
      </footer>
    </div>
  );
}
