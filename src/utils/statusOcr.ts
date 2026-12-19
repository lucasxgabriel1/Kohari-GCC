/**
 * Leitura de prints do Grand Chase Classic:
 * - janela "Status" (valores do personagem)
 * - tela de runas, cuja tabela tem as colunas total | Atributos de Runas | Alteração de Valor
 * Usa Tesseract.js rodando no próprio navegador (arquivos em /ocr, sem servidor externo).
 */

export type StatKey =
  | 'ataqueTotal'
  | 'ataque'
  | 'chanceCritico'
  | 'danoCritico'
  | 'ataqueEspecial'
  | 'danoCostas'
  | 'recuperacaoMp';

export interface StatDef {
  key: StatKey;
  label: string;
  /** true = sempre %, false = número inteiro, 'auto' = decide pelo "%" lido na print */
  isPercent: boolean | 'auto';
}

const DEFS: Record<StatKey, StatDef> = {
  ataqueTotal: { key: 'ataqueTotal', label: 'Ataque Total', isPercent: false },
  ataque: { key: 'ataque', label: 'Ataque', isPercent: false },
  chanceCritico: { key: 'chanceCritico', label: 'Chance de Crítico', isPercent: true },
  danoCritico: { key: 'danoCritico', label: 'Dano Crítico', isPercent: true },
  ataqueEspecial: { key: 'ataqueEspecial', label: 'Ataque Especial', isPercent: false },
  danoCostas: { key: 'danoCostas', label: 'Dano pelas Costas', isPercent: 'auto' },
  recuperacaoMp: { key: 'recuperacaoMp', label: 'Recuperação de MP/AP', isPercent: true },
};

/** Status mostrados na aba Status, na ordem da tela (o Ataque Total é guardado à parte, para o ranking) */
export const TRACKED_STATS: StatDef[] = [
  DEFS.ataque,
  DEFS.chanceCritico,
  DEFS.danoCritico,
  DEFS.ataqueEspecial,
  DEFS.danoCostas,
  DEFS.recuperacaoMp,
];

/** Bônus das runas mostrados (coluna "Atributos de Runas" da tela de runas) */
export const RUNE_STATS: StatDef[] = [
  DEFS.ataqueTotal,
  DEFS.ataque,
  DEFS.ataqueEspecial,
  DEFS.chanceCritico,
  DEFS.danoCritico,
  DEFS.danoCostas,
  DEFS.recuperacaoMp,
];

export const statDef = (key: StatKey) => DEFS[key];

export type StatValues = Partial<Record<StatKey, number>>;
/** Quais valores foram lidos como porcentagem (para os status 'auto') */
export type StatUnits = Partial<Record<StatKey, boolean>>;

export interface ParsedPrint {
  values: StatValues;
  units: StatUnits;
}

// ---------------------------------------------------------------------------
// Parser (texto do OCR -> números)
// ---------------------------------------------------------------------------

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/**
 * Converte o número lido em valor. Porcentagens do jogo sempre têm 2 casas
 * decimais, então "10955%" vira 109,55, "115%" vira 1,15 e "1097 42%" vira 1097,42.
 */
function toNumber(raw: string, isPercent: boolean): number | undefined {
  const digitsOnly = raw.replace(/[^\d]/g, '');
  if (!digitsOnly) return undefined;
  if (isPercent) {
    if (digitsOnly.length < 3) return Number(digitsOnly);
    return Number(digitsOnly.slice(0, -2) + '.' + digitsOnly.slice(-2));
  }
  return Number(digitsOnly);
}

// Um número: dígitos com ponto/vírgula no meio; aceita "1097 42%" (espaço no lugar do ponto)
// só quando o que vem depois é "%", para não juntar duas colunas ("46691 4607").
const NUM = '(\\d[\\d.,]*(?:\\s\\d{2}(?=\\s*%))?)\\s*(%?)';
// Entre o nome e o número, ou entre duas colunas: só símbolos/espaços (sem letras nem dígitos)
const GAP = '[^\\da-z\\n]{0,6}';

// Nome de cada status (sem o número)
const LABELS: Record<StatKey, string> = {
  // o OCR às vezes troca letras de "Total" e põe lixo antes do número ("Ataque Total %Z 1720840")
  ataqueTotal: 'ataque\\s+t[eoa]tal[^\\d\\n]{0,8}?',
  ataqueEspecial: 'ataque\\s+especial',
  // "Ataque" sozinho: não pode ser "Ataque Total" nem "Ataque Especial"
  ataque: '(?:^|[^a-z])ataque(?!\\s*[a-z])',
  chanceCritico: 'chance\\s+de\\s+critico',
  // "Dano Crítico", mas não "Redução de Dano Crítico Recebido"
  danoCritico: '(?<!de\\s)dano\\s+critico(?!\\s+rec)',
  danoCostas: 'dano\\s+pelas\\s+costas',
  // o OCR costuma juntar as palavras: "RecuperaçãodeMP/AP 14257%"
  recuperacaoMp: 'recuperacao\\s*de\\s*mp(?:\\s*\\/\\s*ap)?',
};

const FIRST_COLUMN = Object.fromEntries(
  Object.entries(LABELS).map(([k, label]) => [k, new RegExp(`${label}${GAP}${NUM}`)])
) as Record<StatKey, RegExp>;

const SECOND_COLUMN = Object.fromEntries(
  Object.entries(LABELS).map(([k, label]) => [k, new RegExp(`${label}${GAP}${NUM}${GAP}${NUM}`)])
) as Record<StatKey, RegExp>;

function parseWith(text: string, keys: StatKey[], column: 1 | 2): ParsedPrint {
  const values: StatValues = {};
  const units: StatUnits = {};
  const lines = normalize(text).split(/\r?\n/);
  for (const key of keys) {
    const def = DEFS[key];
    const re = column === 1 ? FIRST_COLUMN[key] : SECOND_COLUMN[key];
    for (const line of lines) {
      const m = re.exec(line);
      if (!m) continue;
      const raw = column === 1 ? m[1] : m[3];
      const pctMark = column === 1 ? m[2] : m[4];
      const pct = def.isPercent === 'auto' ? pctMark === '%' : def.isPercent;
      const value = toNumber(raw, pct);
      if (value !== undefined && !Number.isNaN(value)) {
        values[key] = value;
        units[key] = pct;
        break;
      }
    }
  }
  return { values, units };
}

/** Janela "Status": o número logo depois de cada nome (inclui o Ataque Total, para o ranking) */
export function parseStatusText(text: string): ParsedPrint {
  return parseWith(text, ['ataqueTotal', ...TRACKED_STATS.map((d) => d.key)], 1);
}

/**
 * Tela de runas: a 2ª coluna ("Atributos de Runas") de cada linha.
 * Também devolve o Ataque Total do personagem (1ª coluna), para o ranking.
 */
export function parseRuneText(text: string): { runes: ParsedPrint; characterTotal?: number } {
  const runes = parseWith(
    text,
    RUNE_STATS.map((d) => d.key),
    2
  );
  const total = parseWith(text, ['ataqueTotal'], 1).values.ataqueTotal;
  return { runes, characterTotal: total };
}

// ---------------------------------------------------------------------------
// Preparação da imagem: ampliar, tons de cinza, inverter (texto claro em fundo
// escuro vira texto escuro em fundo claro) e esticar o contraste.
// Cada variante erra em lugares diferentes, então lemos as três e votamos.
// ---------------------------------------------------------------------------

type Variant = { scale: number; channel: 'luma' | 'max' };
const VARIANTS: Variant[] = [
  { scale: 2, channel: 'luma' },
  { scale: 2.5, channel: 'luma' },
  { scale: 2, channel: 'max' },
];

async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function preprocess(img: HTMLImageElement, { scale, channel }: Variant): HTMLCanvasElement {
  // prints grandes não precisam ser ampliadas tanto
  const s = img.naturalWidth > 1400 ? scale / 2 : scale;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * s);
  canvas.height = Math.round(img.naturalHeight * s);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = data.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < px.length; i += 4) {
    const v =
      channel === 'max'
        ? Math.max(px[i], px[i + 1], px[i + 2])
        : Math.round(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]);
    const g = 255 - v;
    px[i] = g;
    hist[g]++;
  }
  // autocontraste ignorando 2% dos extremos
  const total = px.length / 4;
  const cut = total * 0.02;
  let lo = 0,
    hi = 255,
    acc = 0;
  for (; lo < 255 && acc + hist[lo] < cut; lo++) acc += hist[lo];
  acc = 0;
  for (; hi > 0 && acc + hist[hi] < cut; hi--) acc += hist[hi];
  const range = Math.max(1, hi - lo);
  for (let i = 0; i < px.length; i += 4) {
    const v = Math.max(0, Math.min(255, ((px[i] - lo) * 255) / range));
    px[i] = px[i + 1] = px[i + 2] = v;
    px[i + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
}

/** Para cada status, fica o valor que apareceu em mais leituras (empate: a primeira leitura) */
export function vote(reads: ParsedPrint[]): ParsedPrint {
  const values: StatValues = {};
  const units: StatUnits = {};
  const keys = new Set(reads.flatMap((r) => Object.keys(r.values) as StatKey[]));
  for (const key of keys) {
    const counts = new Map<number, { n: number; pct: boolean | undefined; first: number }>();
    reads.forEach((r, idx) => {
      const v = r.values[key];
      if (v === undefined) return;
      const c = counts.get(v);
      if (c) c.n++;
      else counts.set(v, { n: 1, pct: r.units[key], first: idx });
    });
    const best = [...counts.entries()].sort((a, b) => b[1].n - a[1].n || a[1].first - b[1].first)[0];
    if (best) {
      values[key] = best[0];
      if (best[1].pct !== undefined) units[key] = best[1].pct;
    }
  }
  return { values, units };
}

// ---------------------------------------------------------------------------
// OCR
// ---------------------------------------------------------------------------

type TesseractWorker = Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>>;
let workerPromise: Promise<TesseractWorker> | null = null;

const assetBase = () => new URL('ocr/', new URL(import.meta.env.BASE_URL, document.baseURI)).href;

function getWorker(): Promise<TesseractWorker> {
  if (!workerPromise) {
    workerPromise = import('tesseract.js')
      .then(({ createWorker }) =>
        createWorker('por', 1, {
          workerPath: assetBase() + 'worker.min.js',
          corePath: assetBase(),
          // O Tesseract monta "<langPath>/por.traineddata.gz". Terminando o langPath em "?f=",
          // o pedaço que ele acrescenta vira só um parâmetro e o arquivo baixado é o .wasm.
          langPath: assetBase() + 'por-traineddata.wasm?f=',
          gzip: true,
          cacheMethod: 'none',
          workerBlobURL: false,
        })
      )
      .catch((err) => {
        workerPromise = null;
        throw err;
      });
  }
  return workerPromise;
}

/** Lê o texto da print com as três variantes; onProgress vai de 0 a 1 */
async function readTexts(file: Blob, onProgress?: (p: number) => void): Promise<string[]> {
  const [img, worker] = await Promise.all([loadImage(file), getWorker()]);
  const texts: string[] = [];
  for (let i = 0; i < VARIANTS.length; i++) {
    onProgress?.(i / VARIANTS.length);
    const { data } = await worker.recognize(preprocess(img, VARIANTS[i]));
    texts.push(data.text);
  }
  onProgress?.(1);
  return texts;
}

export async function readStatusFromImage(file: Blob, onProgress?: (p: number) => void): Promise<ParsedPrint> {
  const texts = await readTexts(file, onProgress);
  return vote(texts.map(parseStatusText));
}

export async function readRunesFromImage(
  file: Blob,
  onProgress?: (p: number) => void
): Promise<{ runes: ParsedPrint; characterTotal?: number }> {
  const texts = await readTexts(file, onProgress);
  const parsed = texts.map(parseRuneText);
  const runes = vote(parsed.map((p) => p.runes));
  const totals = vote(
    parsed.map((p) => ({
      values: p.characterTotal === undefined ? {} : { ataqueTotal: p.characterTotal },
      units: {},
    }))
  );
  return { runes, characterTotal: totals.values.ataqueTotal };
}

/** Miniatura da print das runas (JPEG pequeno, para guardar no navegador) */
export async function makeThumbnail(file: Blob, maxWidth = 640): Promise<string> {
  const img = await loadImage(file);
  const scale = Math.min(1, maxWidth / img.naturalWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.78);
}
