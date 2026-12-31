// Copia os arquivos do leitor de prints (Tesseract.js) para public/ocr,
// para o site funcionar sem baixar nada de outros servidores.
import { cpSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const out = join(process.cwd(), 'public', 'ocr');
mkdirSync(out, { recursive: true });

const tesseractDir = dirname(require.resolve('tesseract.js/package.json'));
const coreDir = dirname(require.resolve('tesseract.js-core/package.json'));
const porDir = dirname(require.resolve('@tesseract.js-data/por/package.json'));

const files = [
  [join(tesseractDir, 'dist', 'worker.min.js'), 'worker.min.js'],
  [join(coreDir, 'tesseract-core-lstm.wasm.js'), 'tesseract-core-lstm.wasm.js'],
  [join(coreDir, 'tesseract-core-simd-lstm.wasm.js'), 'tesseract-core-simd-lstm.wasm.js'],
  [join(coreDir, 'tesseract-core-relaxedsimd-lstm.wasm.js'), 'tesseract-core-relaxedsimd-lstm.wasm.js'],
  // Extensão .wasm porque o servidor das páginas do Claude recusa .gz e .traineddata.
  // O conteúdo continua sendo o .traineddata.gz; o Tesseract descompacta pelos bytes iniciais.
  [join(porDir, '4.0.0_best_int', 'por.traineddata.gz'), 'por-traineddata.wasm'],
];

for (const [src, name] of files) {
  if (!existsSync(src)) throw new Error(`Arquivo do OCR não encontrado: ${src}`);
  cpSync(src, join(out, name));
}
console.log(`OCR: ${files.length} arquivos copiados para public/ocr`);
