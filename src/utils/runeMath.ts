/**
 * Módulo de Cálculos Matemáticos de Probabilidade para Runas de Habilidade do Grand Chase
 * Todas as probabilidades internas operam estritamente em formato decimal (0 a 1).
 */

export type RuneSearchMode = 'ANY' | 'ALL'; // Modo A (Qualquer uma - OU) vs Modo B (Todas simultâneas - E)

export interface RuneCalculationInput {
  lockedSlots: 0 | 1 | 2; // Quantidade de slots travados
  searchMode: RuneSearchMode; // 'ANY' (Modo A) ou 'ALL' (Modo B)
  skillsProbabilities: number[]; // Probabilidades individuais em decimal (ex: [0.07, 0.07])
  attempts: number; // Número de tentativas T
}

export interface RuneCalculationResult {
  freeSlots: number; // N slots livres (3 - lockedSlots)
  costPerAttempt: number; // Custo em pergaminhos por tentativa (1 + lockedSlots)
  singleAttemptChance: number; // Probabilidade P em 1 tentativa (decimal)
  cumulativeChance: number; // Probabilidade acumulada P_acumulada (decimal)
  totalScrollsSpent: number; // Total de pergaminhos gastos
  averageAttempts: number; // Tentativas médias até o sucesso (1 / P)
  averageScrolls: number; // Pergaminhos médios até o sucesso ((1 + lockedSlots) / P)
}

/**
 * Retorna o número máximo de habilidades que o usuário pode buscar
 * com base na quantidade de slots livres.
 * - 0 travados (3 livres): 1, 2 ou 3
 * - 1 travado (2 livres): 1 ou 2
 * - 2 travados (1 livre): 1
 */
export function getMaxSearchableSkills(lockedSlots: 0 | 1 | 2): number {
  return 3 - lockedSlots;
}

/**
 * Calcula a probabilidade de sucesso em uma única tentativa.
 *
 * Cada slot livre sorteia uma habilidade de forma independente, e a mesma
 * habilidade PODE se repetir em mais de um slot (ex: A + A + B).
 *
 * Modo A (Qualquer uma das habilidades - OU):
 * P = 1 - (1 - p)^N, onde p = soma das probabilidades das habilidades aceitáveis.
 *
 * Modo B (Todas as habilidades - E), via inclusão-exclusão:
 * P = Σ sobre cada subconjunto S das habilidades desejadas de (-1)^|S| × (1 - Σ p_i em S)^N
 * Ex: 2 habilidades em 3 slots: P = 1 - (1-pA)^3 - (1-pB)^3 + (1-pA-pB)^3
 * Isso conta corretamente casos como A+A+B, A+B+B e A+B+X.
 */
export function calculateSingleAttemptChance(
  lockedSlots: 0 | 1 | 2,
  searchMode: RuneSearchMode,
  skillsProbabilities: number[]
): number {
  const N = 3 - lockedSlots;
  const K = skillsProbabilities.length;

  if (K === 0 || N <= 0) return 0;

  // Não é possível obter mais habilidades distintas do que slots livres
  if (K > N) return 0;

  const probs = skillsProbabilities.map((p) => Math.min(1, Math.max(0, p || 0)));

  if (searchMode === 'ANY') {
    const sumP = Math.min(1, probs.reduce((acc, p) => acc + p, 0));
    return 1 - Math.pow(1 - sumP, N);
  }

  // Modo B: inclusão-exclusão sobre as habilidades que "faltam"
  let P = 0;
  for (let mask = 0; mask < 1 << K; mask++) {
    let missingMass = 0;
    let bits = 0;
    for (let i = 0; i < K; i++) {
      if (mask & (1 << i)) {
        missingMass += probs[i];
        bits++;
      }
    }
    const term = Math.pow(Math.max(0, 1 - missingMass), N);
    P += bits % 2 === 0 ? term : -term;
  }
  return Math.min(1, Math.max(0, P));
}

/**
 * Função central de cálculo de runa com todas as métricas unificadas.
 */
export function calculateRuneProbability(input: RuneCalculationInput): RuneCalculationResult {
  const { lockedSlots, searchMode, skillsProbabilities, attempts } = input;
  const freeSlots = 3 - lockedSlots;
  const costPerAttempt = 1 + lockedSlots;

  const P = calculateSingleAttemptChance(lockedSlots, searchMode, skillsProbabilities);

  // Chance acumulada em T tentativas: P_acumulada = 1 - (1 - P)^T
  const cumulativeChance = attempts > 0 && P > 0
    ? 1 - Math.pow(1 - P, attempts)
    : 0;

  // Total de pergaminhos gastos
  const totalScrollsSpent = attempts * costPerAttempt;

  // Média estatística:
  // Tentativas médias = 1 / P
  // Pergaminhos médios = (1 + lockedSlots) / P
  const averageAttempts = P > 0 ? 1 / P : Infinity;
  const averageScrolls = P > 0 ? costPerAttempt / P : Infinity;

  return {
    freeSlots,
    costPerAttempt,
    singleAttemptChance: P,
    cumulativeChance,
    totalScrollsSpent,
    averageAttempts,
    averageScrolls,
  };
}

/**
 * Formata um valor decimal (0 a 1) para porcentagem com precisão controlada.
 * Se >= 0.9999, pode formatar como 99.99% ou similar para manter rigor de RNG.
 */
/** Formata número no padrão brasileiro (vírgula decimal). Sem separador de milhar, como no jogo. */
export function formatNumberBR(value: number, maxDecimals = 2, minDecimals = 0): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
    useGrouping: false,
  });
}

export function formatPercentage(decimalValue: number, decimals = 4): string {
  return formatPercentageRaw(decimalValue, decimals).replace('.', ',');
}

function formatPercentageRaw(decimalValue: number, decimals = 4): string {
  if (decimalValue <= 0) return '0%';
  const pct = decimalValue * 100;
  if (pct >= 99.999) return '99.999%';
  if (pct >= 99.99) return '99.99%';
  const fixed = pct.toFixed(decimals);
  const clean = parseFloat(fixed).toString();
  if (!clean.includes('.')) {
    return `${clean}%`;
  }
  const parts = clean.split('.');
  if (parts[1].length < 2) {
    return `${pct.toFixed(2)}%`;
  }
  return `${clean}%`;
}
