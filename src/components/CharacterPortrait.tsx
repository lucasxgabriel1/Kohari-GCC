import React from 'react';
import { GCCharacter } from '../data/gcCharacters';

const GRID_SRC = '/assets/aistudio/personagens_grade.png';

/** Retrato recortado da grade de personagens (13 colunas × 2 linhas) */
export const Portrait: React.FC<{ char: GCCharacter; size?: number }> = ({ char, size = 36 }) => (
  <span
    aria-hidden="true"
    className="shrink-0 rounded-lg border border-stone-700 bg-stone-900"
    style={{
      width: size,
      height: size * (383 / 2 / (2170 / 13)),
      backgroundImage: `url(${GRID_SRC})`,
      backgroundSize: '1300% 200%',
      backgroundPosition: `${(char.col / 12) * 100}% ${char.row * 100}%`,
    }}
  />
);

