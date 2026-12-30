import DOMMatrixCtor from '@thednp/dommatrix';

/** pdf.js (via pdf-parse) forventer DOMMatrix i Node. */
export function installPdfDomMatrixPolyfill(): void {
  if (typeof globalThis.DOMMatrix !== 'undefined') return;
  globalThis.DOMMatrix = DOMMatrixCtor as unknown as typeof DOMMatrix;
}