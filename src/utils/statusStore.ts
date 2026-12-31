import { StatUnits, StatValues } from './statusOcr';

export interface PrintRecord {
  values: StatValues;
  units: StatUnits;
  /** ISO da última atualização */
  updatedAt: string;
}

export interface RunesRecord extends PrintRecord {
  /** Miniatura JPEG (data URL) da última print das runas */
  thumb?: string;
}

export interface CharacterRecord {
  /** Janela Status do jogo */
  status?: PrintRecord;
  /** Coluna "Atributos de Runas" da tela de runas */
  runes?: RunesRecord;
  /** Ataque Total do personagem (da print mais recente que o mostrou), para o ranking */
  total?: { value: number; updatedAt: string };
}

export type CharacterRecords = Record<string, CharacterRecord>;

const KEY = 'kohari-status-v2';
const OLD_KEY = 'kohari-status-v1';

/** Lê os registros salvos neste navegador (vazio se não houver ou se o navegador bloquear) */
export function loadCharacterRecords(): CharacterRecords {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as CharacterRecords) : {};
    }
    // formato antigo: { [personagem]: { values, units, updatedAt } } -> só status
    const old = localStorage.getItem(OLD_KEY);
    if (!old) return {};
    const parsedOld = JSON.parse(old) as Record<string, PrintRecord>;
    const migrated: CharacterRecords = {};
    for (const [id, rec] of Object.entries(parsedOld ?? {})) {
      if (rec && typeof rec === 'object' && rec.values) migrated[id] = { status: rec };
    }
    return migrated;
  } catch {
    return {};
  }
}

/** Salva os registros; devolve false se o navegador não permitir guardar (ou faltar espaço) */
export function saveCharacterRecords(records: CharacterRecords): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(records));
    return true;
  } catch {
    return false;
  }
}

export const hasAnyData = (r?: CharacterRecord) =>
  !!r && (Object.keys(r.status?.values ?? {}).length > 0 || Object.keys(r.runes?.values ?? {}).length > 0);
