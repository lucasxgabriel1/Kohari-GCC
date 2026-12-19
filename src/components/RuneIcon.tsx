import React from 'react';

interface RuneIconProps {
  variant: 'skill' | 'stat';
  className?: string;
  title?: string;
}

// Ícones oficiais do Grand Chase Classic sobre o slot roxo de raridade lendária
const SRC: Record<RuneIconProps['variant'], string> = {
  skill: '/assets/runes/runa_habilidade.png',
  stat: '/assets/runes/runa_atributo.png',
};

export const RuneIcon: React.FC<RuneIconProps> = ({ variant, className = 'w-10 h-10', title }) => (
  <img
    src={SRC[variant]}
    alt={title ?? ''}
    className={`${className} object-contain drop-shadow-[0_4px_10px_rgb(0_0_0/0.5)]`}
    draggable={false}
  />
);
