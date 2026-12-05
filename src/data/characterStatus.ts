/**
 * Status atual do personagem, lido da janela "Status" do jogo.
 * Para atualizar: mande uma print da janela de Status para o Claude no chat.
 * Os nomes seguem exatamente o texto do jogo.
 */

export interface StatusEntry {
  name: string;
  /** Valor como aparece no jogo (com % quando houver) */
  value: string;
}

export interface CharacterStatus {
  /** Nome do personagem (a janela de Status não mostra) */
  character: string | null;
  /** Data da print (AAAA-MM-DD) */
  updatedAt: string;
  mode: 'Missão' | 'PvP';
  rank: string;
  totalAttack: number;
  /** Coluna da esquerda, na ordem do jogo */
  left: StatusEntry[];
  /** Coluna da direita, na ordem do jogo */
  right: StatusEntry[];
}

export const CHARACTER_STATUS: CharacterStatus = {
  character: null,
  updatedAt: '2026-12-05',
  mode: 'Missão',
  rank: 'SS+',
  totalAttack: 1720840,
  left: [
    { name: 'Ataque', value: '37003' },
    { name: 'Chance de Crítico', value: '109.55%' },
    { name: 'Dano Crítico', value: '1097.42%' },
    { name: 'Ataque Especial', value: '30904' },
    { name: 'Recuperação de HP', value: '19.13%' },
    { name: 'Chance de Lança Infernal', value: '10.00%' },
    { name: 'Dano da Lança Infernal', value: '760' },
    { name: 'Resistência a Contaminação', value: '27.73%' },
  ],
  right: [
    { name: 'Defesa', value: '13494' },
    { name: 'HP', value: '13429' },
    { name: 'Redução de Dano Crítico Recebido', value: '30.80%' },
    { name: 'Defesa Especial', value: '2164' },
    { name: 'Recuperação de MP/AP', value: '142.57%' },
    { name: 'Redução do Custo de MP/AP do Contra-Ataque', value: '8.35%' },
    { name: 'EXP Adquirido', value: '110.50%' },
    { name: 'GP Adquirido', value: '0.00%' },
  ],
};
