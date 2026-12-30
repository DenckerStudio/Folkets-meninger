/** pdf.js (via pdf-parse) forventer DOMMatrix i Node — lastes bare ved PDF-parsing. */
export async function ensurePdfDomMatrixPolyfill(): Promise<boolean> {
  if (typeof globalThis.DOMMatrix !== 'undefined') {
    const probe = new globalThis.DOMMatrix([1, 0, 0, 1, 0, 0]);
    const p = probe.transformPoint?.({ x: 1, y: 1 });
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) return true;
  }
  try {
    const { DOMMatrix: NapiDomMatrix } = await import('@napi-rs/canvas');
    globalThis.DOMMatrix = NapiDomMatrix as unknown as typeof DOMMatrix;
    const probe = new globalThis.DOMMatrix([1, 0, 0, 1, 0, 0]);
    const p = probe.transformPoint?.({ x: 1, y: 1 });
    return Boolean(p && Number.isFinite(p.x) && Number.isFinite(p.y));
  } catch {
    return false;
  }
}