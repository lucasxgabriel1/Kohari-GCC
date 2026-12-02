import React, { useId } from 'react';

interface RuneIconProps {
  variant: 'skill' | 'stat';
  className?: string;
  title?: string;
}

/**
 * Ícones vetoriais das runas (desenho próprio, nítido em qualquer tamanho).
 * - skill: cristal em gota com espiral gravada e brilho dourado
 * - stat: disco de pedra com runa entalhada e brilho ciano
 */
export const RuneIcon: React.FC<RuneIconProps> = ({ variant, className = 'w-10 h-10', title }) => {
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `${name}-${uid}`;
  const a11y = title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true as const };

  if (variant === 'skill') {
    return (
      <svg viewBox="0 0 64 64" className={className} {...a11y}>
        <defs>
          <radialGradient id={id('aura')} cx="50%" cy="55%" r="50%">
            <stop offset="0" stopColor="#f0c14b" stopOpacity=".35" />
            <stop offset="1" stopColor="#f0c14b" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={id('body')} x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0" stopColor="#e9eef9" />
            <stop offset=".45" stopColor="#8a97bb" />
            <stop offset="1" stopColor="#2d3a60" />
          </linearGradient>
          <linearGradient id={id('facet')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity=".55" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <filter id={id('glow')} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="1.6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <circle cx="32" cy="36" r="27" fill={`url(#${id('aura')})`} />
        {/* sombra no chão */}
        <ellipse cx="32" cy="60" rx="14" ry="2.6" fill="#000" opacity=".35" />

        <g transform="translate(32 34) scale(1.12) translate(-32 -34)">
        {/* gota de cristal */}
        <path
          d="M32 5C27 15 14 25 14 38a18 18 0 0 0 36 0C50 25 37 15 32 5Z"
          fill={`url(#${id('body')})`}
          stroke="#0a1022"
          strokeWidth="1.5"
        />
        {/* faceta de luz */}
        <path d="M31 9C27 17 19 25 18 35c3-6 8-11 13-14Z" fill={`url(#${id('facet')})`} />
        {/* aresta interna */}
        <path
          d="M32 5C27 15 14 25 14 38a18 18 0 0 0 36 0C50 25 37 15 32 5Z"
          fill="none"
          stroke="#fbe7a8"
          strokeOpacity=".35"
          strokeWidth="1"
          transform="translate(32 36) scale(.86) translate(-32 -36)"
        />

        {/* espiral gravada */}
        <g filter={`url(#${id('glow')})`} fill="none" stroke="#f7d778" strokeWidth="2.6" strokeLinecap="round">
          <path d="M32 46c-6 0-9-4.5-9-8.5 0-5 4-8 8-8 3.5 0 6 2.5 6 5.5 0 2.8-2 4.6-4.4 4.6-2 0-3.4-1.4-3.4-3.2" />
          <path d="M37 26c3 2 5.5 5.5 5.5 10" strokeWidth="1.8" strokeOpacity=".8" />
        </g>
        {/* brilho na ponta */}
        <circle cx="29.5" cy="14" r="1.4" fill="#fff" opacity=".9" />
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 64 64" className={className} {...a11y}>
      <defs>
        <radialGradient id={id('aura')} cx="50%" cy="50%" r="50%">
          <stop offset=".55" stopColor="#38e1e8" stopOpacity=".28" />
          <stop offset="1" stopColor="#38e1e8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('rim')} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor="#b3bedb" />
          <stop offset=".5" stopColor="#627093" />
          <stop offset="1" stopColor="#1c2747" />
        </linearGradient>
        <radialGradient id={id('face')} cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#44517a" />
          <stop offset="1" stopColor="#111930" />
        </radialGradient>
        <filter id={id('glow')} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.8" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <circle cx="32" cy="32" r="31" fill={`url(#${id('aura')})`} />

      {/* aro de pedra com entalhes */}
      <circle cx="32" cy="32" r="25" fill={`url(#${id('rim')})`} stroke="#0a1022" strokeWidth="1.5" />
      <g stroke="#0a1022" strokeWidth="1.6" strokeLinecap="round" opacity=".55">
        <path d="M32 7.5v3" />
        <path d="M56.5 32h-3" />
        <path d="M32 56.5v-3" />
        <path d="M7.5 32h3" />
      </g>
      {/* face interna rebaixada */}
      <circle cx="32" cy="32" r="18.5" fill={`url(#${id('face')})`} stroke="#0a1022" strokeWidth="1.2" />
      <path d="M17 26a16 16 0 0 1 12-10" fill="none" stroke="#e9eef9" strokeOpacity=".35" strokeWidth="1.5" strokeLinecap="round" />

      {/* runa entalhada brilhando */}
      <g filter={`url(#${id('glow')})`} fill="none" stroke="#5ff3f7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M28.5 21.5v21" />
        <path d="M28.5 23.5l8 5.5-8 5.5" />
        <path d="M33.5 42.5l3.5-3" strokeWidth="2.2" />
      </g>
    </svg>
  );
};
