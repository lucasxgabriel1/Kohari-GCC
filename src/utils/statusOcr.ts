/**
 * Leitura dos status a partir de uma print da janela "Status" do Grand Chase Classic.
 * Usa Tesseract.js rodando no próprio navegador (arquivos em /ocr, sem servidor externo).
 */

export type StatKey = 'ataque' | 'chanceCritico' | 'danoCritico' | 'ataqueEspecial' | 'danoCostas' | 'recuperacaoMp';

export interface StatDef {
  key: StatKey;
  label: string;
  /** true = sempre %, false = número inteiro, 'auto' = decide pelo "%" lido na print */
  isPercent: boolean | 'auto';
}

/** Os status acompanhados, na ordem em que aparecem na tela */
export const TRACKED_STATS: StatDef[] = [
  { key: 'ataque', label: 'Ataque', isPercent: false },
  { key: 'chanceCritico', label: 'Chance de Crítico', isPercent: true },
  { key: 'danoCritico', label: 'Dano Crítico', isPercent: true },
  { key: 'ataqueEspecial', label: 'Ataque Especial', isPercent: false },
  { key: 'danoCostas', label: 'Dano pelas Costas', isPercent: 'auto' },
  { key: 'recuperacaoMp', label: 'Recuperação de MP/AP', isPercent: true },
];

export type StatValues = Partial<Record<StatKey, number>>;
/** Quais valores foram lidos como porcentagem (para os status 'auto') */
export type StatUnits = Partial<Record<StatKey, boolean>>;

// ---------------------------------------------------------------------------
// Parser (texto do OCR -> números)
// ---------------------------------------------------------------------------

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/**
 * Converte o número lido em valor. Porcentagens do jogo sempre têm 2 casas
 * decimais, então "10955%" vira 109,55 e "1097 42%" vira 1097,42.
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

// Cada padrão captura o número logo depois do nome do status.
// O grupo aceita dígitos com ponto, vírgula ou espaço no meio (erros comuns do OCR).
const NUM = '(\\d[\\d.,]*(?:\\s\\d{2})?)\\s*(%?)';

const PATTERNS: Record<StatKey, RegExp> = {
  ataqueEspecial: new RegExp(`ataque\\s+especial\\W*${NUM}`),
  // "Ataque" sozinho: não pode ser "Ataque Total" nem "Ataque Especial"
  ataque: new RegExp(`(?:^|[^a-z])ataque(?!\\s*(?:total|especial))\\W*${NUM}`),
  chanceCritico: new RegExp(`chance\\s+de\\s+critico\\W*${NUM}`),
  // "Dano Crítico", mas não "Redução de Dano Crítico Recebido"
  danoCritico: new RegExp(`(?<!de\\s)dano\\s+critico(?!\\s+rec)\\W*${NUM}`),
  danoCostas: new RegExp(`dano\\s+pelas\\s+costas\\W*${NUM}`),
  // o OCR costuma juntar as palavras: "RecuperaçãodeMP/AP 14257%"
  recuperacaoMp: new RegExp(`recuperacao\\s*de\\s*mp(?:\\s*\\/\\s*ap)?\\W*${NUM}`),
};

export function parseStatusText(text: string): { values: StatValues; units: StatUnits } {
  const result: StatValues = {};
  const units: StatUnits = {};
  const lines = normalize(text).split(/\r?\n/);
  for (const def of TRACKED_STATS) {
    for (const line of lines) {
      const m = PATTERNS[def.key].exec(line);
      if (m) {
        const pct = def.isPercent === 'auto' ? m[2] === '%' : def.isPercent;
        const value = toNumber(m[1], pct);
        if (value !== undefined && !Number.isNaN(value)) {
          result[def.key] = value;
          units[def.key] = pct;
          break;
        }
      }
    }
  }
  return { values: result, units };
}

// ---------------------------------------------------------------------------
// Preparação da imagem: ampliar 2x, tons de cinza, inverter (texto claro em
// fundo escuro vira texto escuro em fundo claro) e esticar o contraste.
// ---------------------------------------------------------------------------

async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // a imagem já foi decodificada; pode liberar a URL depois de desenhar
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

async function preprocess(file: Blob): Promise<HTMLCanvasElement> {
  const img = await loadImage(file);
  const scale = img.naturalWidth < 1400 ? 2 : 1;
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth * scale;
  canvas.height = img.naturalHeight * scale;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = data.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < px.length; i += 4) {
    const g = 255 - Math.round(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]);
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

// ---------------------------------------------------------------------------
// OCR
// ---------------------------------------------------------------------------

type TesseractWorker = Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>>;
let workerPromise: Promise<TesseractWorker> | null = null;
let progressListener: ((p: number) => void) | undefined;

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
          logger: (m: { status: string; progress: number }) => {
            if (m.status === 'recognizing text') progressListener?.(m.progress);
          },
        })
      )
      .catch((err) => {
        workerPromise = null;
        throw err;
      });
  }
  return workerPromise;
}

export interface ReadResult {
  values: StatValues;
  units: StatUnits;
  text: string;
}

export async function readStatusFromImage(file: Blob, onProgress?: (p: number) => void): Promise<ReadResult> {
  progressListener = onProgress;
  try {
    const [canvas, worker] = await Promise.all([preprocess(file), getWorker()]);
    const { data } = await worker.recognize(canvas);
    return { ...parseStatusText(data.text), text: data.text };
  } finally {
    progressListener = undefined;
  }
}
