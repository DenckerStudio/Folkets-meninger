import { DOMMatrix as NapiDomMatrix } from '@napi-rs/canvas';

/** pdf.js (via pdf-parse) forventer DOMMatrix i Node — @napi-rs/canvas har fungerende transformPoint. */
export function installPdfDomMatrixPolyfill(): void {
  if (typeof globalThis.DOMMatrix !== 'undefined') {
    const probe = new globalThis.DOMMatrix([1, 0, 0, 1, 0, 0]);
    const p = probe.transformPoint?.({ x: 1, y: 1 });
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) return;
  }
  globalThis.DOMMatrix = NapiDomMatrix as unknown as typeof DOMMatrix;
}