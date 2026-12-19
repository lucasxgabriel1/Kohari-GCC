import { StatUnits, StatValues } from './statusOcr';

export interface CharacterStatusRecord {
  values: StatValues;
  units: StatUnits;
  /** ISO da última atualização */
  updatedAt: string;
}

export type StatusRecords = Record<string, CharacterStatusRecord>;

const KEY = 'kohari-status-v1';

/** Lê os status salvos neste navegador (vazio se não houver ou se o navegador bloquear) */
export function loadStatusRecords(): StatusRecords {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as StatusRecords) : {};
  } catch {
    return {};
  }
}

/** Salva os status; devolve false se o navegador não permitir guardar */
export function saveStatusRecords(records: StatusRecords): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(records));
    return true;
  } catch {
    return false;
  }
}
