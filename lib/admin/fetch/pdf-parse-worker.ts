import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);

let configured = false;

function pdfWorkerFilePath(): string {
  const entry = require.resolve('pdf-parse');
  const distRoot = join(dirname(entry), '..', '..');
  return join(distRoot, 'worker', 'pdf.worker.mjs');
}

/** Point pdf.js at the traced worker file (Next standalone omits implicit worker paths). */
export function ensurePdfParseWorker(): void {
  if (configured) return;
  const workerPath = pdfWorkerFilePath();
  const { PDFParse } = require('pdf-parse') as { PDFParse: { setWorker: (src?: string) => string } };
  PDFParse.setWorker(pathToFileURL(workerPath).href);
  configured = true;
}

export function resolvedPdfWorkerPath(): string {
  return pdfWorkerFilePath();
}