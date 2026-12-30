import React, { useEffect, useId, useState } from 'react';
import { SkillRuneSection } from './components/SkillRuneSection';
import { StatRuneSection } from './components/StatRuneSection';
import { GuidesSection } from './components/GuidesSection';
import { StatusSection } from './components/StatusSection';
import { NotesSection } from './components/NotesSection';
import { DailiesSection } from './components/DailiesSection';
import { EvolutionGuide } from './components/EvolutionGuide';
import { BookOpen, BarChart3, NotebookPen, CalendarCheck, Route, Menu, X } from 'lucide-react';
import { RuneIcon } from './components/RuneIcon';

export type MainRuneSlot = 'skill' | 'stat' | 'status' | 'notes' | 'dailies' | 'evolution' | 'guides';

const SLOTS: {
  id: MainRuneSlot;
  label: string;
  hint: string;
  icon?: 'skill' | 'stat';
}[] = [
  { id: 'skill', label: 'Runa de habilidade', hint: 'Chance de completar a runa', icon: 'skill' },
  { id: 'stat', label: 'Runa de atributo', hint: 'Comparar duas runas', icon: 'stat' },
  { id: 'status', label: 'Status', hint: 'Status de cada personagem' },
  { id: 'notes', label: 'Anotações', hint: 'Equivalências e comparador de dano' },
  { id: 'dailies', label: 'Diárias e semanais', hint: 'Void, 10F e sets por personagem' },
  { id: 'evolution', label: 'Guia de Evolução', hint: 'O que fazer, em ordem' },
  { id: 'guides', label: 'Guias', hint: 'Runas recomendadas por classe' },
];

const readSlotFromHash = (): MainRuneSlot => {
  const h = typeof window !== 'undefined' ? window.location.hash.replace('#', '') : '';
  return h === 'stat' || h === 'guides' || h === 'skill' || h === 'status' || h === 'notes' || h === 'dailies' || h === 'evolution' ? h : 'skill';
};

const BrandMark: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => {
  // id único: o logo aparece mais de uma vez na página (barra lateral e cabeçalho do celular)
  const gid = `brandGold-${useId().replace(/:/g, '')}`;
  return (
  <svg viewBox="0 0 64 64" className={`${className} shrink-0`} aria-hidden="true">
    <defs>
      <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fbe7a8" />
        <stop offset="1" stopColor="#b8841c" />
      </linearGradient>
    </defs>
    <path d="M32 3 58 18v28L32 61 6 46V18z" fill="#111930" stroke={`url(#${gid})`} strokeWidth="3" />
    <path d="M32 11 51 22v20L32 53 13 42V22z" fill="none" stroke="#f0c14b" strokeOpacity=".25" strokeWidth="1.5" />
    <path d="M27 19v26M27 19l11 7.5M27 31l11 7.5" stroke={`url(#${gid})`} strokeWidth="3.5" fill="none" strokeLinecap="round" />
  </svg>
  );
};

const Brand: React.FC = () => (
  <div className="flex items-center gap-3 min-w-0">
    <BrandMark />
    <div className="leading-tight min-w-0">
      <h1 className="text-[17px] font-bold text-amber-200 leading-tight text-balance">Calculadora de Runas</h1>
      <p className="text-[11px] uppercase tracking-[0.18em] text-stone-400 font-semibold mt-1">Grand Chase Classic</p>
    </div>
  </div>
);

/** Conteúdo da barra lateral (o mesmo no computador e no menu do celular) */
const SidebarContent: React.FC<{
  selected: MainRuneSlot;
  onSelect: (id: MainRuneSlot) => void;
  /** Espaço à direita do logo para o botão de fechar (menu do celular) */
  withCloseButton?: boolean;
}> = ({ selected, onSelect, withCloseButton }) => (
  <div className="flex flex-col h-full">
    <div className={`pl-5 pt-6 pb-5 border-b border-stone-800/80 ${withCloseButton ? 'pr-14' : 'pr-5'}`}>
      <Brand />
    </div>

    <nav aria-label="Seções" className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
      {SLOTS.map((slot) => {
        const active = selected === slot.id;
        return (
          <button
            key={slot.id}
            onClick={() => onSelect(slot.id)}
            aria-current={active ? 'page' : undefined}
            className={`group relative w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left cursor-pointer min-h-14 ${
              active
                ? 'bg-gradient-to-r from-stone-800 to-stone-800/40 text-amber-200 shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]'
                : 'text-stone-300 hover:text-stone-50 hover:bg-stone-800/50'
            }`}
          >
            {/* indicador da seção ativa */}
            <span
              aria-hidden="true"
              className={`absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full ${active ? 'bg-amber-400' : 'bg-transparent'}`}
            />
            <span
              className={`flex w-10 h-10 shrink-0 items-center justify-center rounded-lg overflow-hidden ${
                slot.icon
                  ? active
                    ? 'ring-2 ring-amber-400/80'
                    : 'opacity-75 group-hover:opacity-100'
                  : `border ${active ? 'border-amber-400/60 bg-stone-950' : 'border-stone-700 bg-stone-950/60'}`
              }`}
            >
              {slot.icon ? (
                <RuneIcon variant={slot.icon} className="w-full h-full" />
              ) : slot.id === 'status' ? (
                <BarChart3 className={`w-5 h-5 ${active ? 'text-amber-300' : 'text-stone-400'}`} />
              ) : slot.id === 'notes' ? (
                <NotebookPen className={`w-5 h-5 ${active ? 'text-amber-300' : 'text-stone-400'}`} />
              ) : slot.id === 'dailies' ? (
                <CalendarCheck className={`w-5 h-5 ${active ? 'text-amber-300' : 'text-stone-400'}`} />
              ) : slot.id === 'evolution' ? (
                <Route className={`w-5 h-5 ${active ? 'text-amber-300' : 'text-stone-400'}`} />
              ) : (
                <BookOpen className={`w-5 h-5 ${active ? 'text-amber-300' : 'text-stone-400'}`} />
              )}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold truncate">{slot.label}</span>
              <span className="block text-xs text-stone-400 truncate">{slot.hint}</span>
            </span>
          </button>
        );
      })}
    </nav>

    <div className="px-5 py-4 border-t border-stone-800/80 text-[11px] leading-relaxed text-stone-500">
      <p>
        <span className="font-display font-bold text-stone-300">Kohari</span> · Calculadora de Runas para Grand Chase
        Classic
      </p>
      <p>Projeto de fã, sem vínculo com a KOG Games.</p>
    </div>
  </div>
);

export default function App() {
  const [selectedSlot, setSelectedSlot] = useState<MainRuneSlot>(readSlotFromHash);
  const [menuOpen, setMenuOpen] = useState(false);

  // Mantém a seção no endereço (#skill, #stat, #status, #guides) para poder compartilhar o link
  useEffect(() => {
    const onHash = () => setSelectedSlot(readSlotFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Menu do celular: fecha com Esc e trava a rolagem da página enquanto aberto
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [menuOpen]);

  const selectSlot = (id: MainRuneSlot) => {
    setSelectedSlot(id);
    setMenuOpen(false);
    try {
      history.replaceState(null, '', `#${id}`);
    } catch {
      /* ambiente sem history (ex: iframe restrito) */
    }
    window.scrollTo({ top: 0 });
  };

  const current = SLOTS.find((s) => s.id === selectedSlot)!;

  return (
    <div className="min-h-screen text-stone-100 font-sans lg:flex">
      {/* Barra lateral fixa (computador) */}
      <aside className="hidden lg:block w-72 shrink-0 sticky top-0 h-screen border-r border-amber-400/15 bg-stone-950/80 backdrop-blur-xl">
        <SidebarContent selected={selectedSlot} onSelect={selectSlot} />
      </aside>

      {/* Cabeçalho com botão de menu (celular e tablet) */}
      <header className="lg:hidden sticky top-0 z-30 border-b border-amber-400/15 bg-stone-950/90 backdrop-blur-xl">
        <div className="flex items-center gap-3 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Abrir menu"
            aria-expanded={menuOpen}
            className="w-11 h-11 shrink-0 flex items-center justify-center rounded-xl border border-stone-700 bg-stone-900 text-stone-200 hover:border-amber-400/60 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <BrandMark className="w-8 h-8" />
          <div className="min-w-0 leading-tight">
            <p className="text-[11px] text-stone-400 truncate">Calculadora de Runas</p>
            <p className="text-sm font-bold text-amber-200 truncate">{current.label}</p>
          </div>
        </div>
      </header>

      {/* Menu lateral deslizante (celular e tablet) */}
      <div className={`lg:hidden fixed inset-0 z-40 ${menuOpen ? '' : 'pointer-events-none'}`} aria-hidden={!menuOpen}>
        <div
          onClick={() => setMenuOpen(false)}
          className={`absolute inset-0 bg-black/60 transition-opacity duration-200 ${menuOpen ? 'opacity-100' : 'opacity-0'}`}
        />
        <aside
          role="dialog"
          aria-label="Menu"
          className={`absolute inset-y-0 left-0 w-[min(20rem,85vw)] bg-stone-950 border-r border-amber-400/20 shadow-2xl transition-transform duration-200 ${
            menuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label="Fechar menu"
            className="absolute top-4 right-3 w-10 h-10 flex items-center justify-center rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <SidebarContent selected={selectedSlot} onSelect={selectSlot} withCloseButton />
        </aside>
      </div>

      <main className="flex-1 min-w-0">
        <div className={`${selectedSlot === 'dailies' ? 'max-w-none 2xl:px-8' : 'max-w-6xl lg:px-10'} mx-auto px-4 sm:px-6 py-6 sm:py-8 lg:py-10`}>
          {selectedSlot === 'skill' ? (
            <SkillRuneSection />
          ) : selectedSlot === 'stat' ? (
            <StatRuneSection />
          ) : selectedSlot === 'status' ? (
            <StatusSection />
          ) : selectedSlot === 'notes' ? (
            <NotesSection />
          ) : selectedSlot === 'dailies' ? (
            <DailiesSection />
          ) : selectedSlot === 'evolution' ? (
            <EvolutionGuide />
          ) : (
            <GuidesSection />
          )}
        </div>
      </main>
    </div>
  );
}
