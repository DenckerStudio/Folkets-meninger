/** pdf.js (via pdf-parse) forventer DOMMatrix i Node — sett minimal stub når den mangler. */
export function installPdfDomMatrixPolyfill(): void {
  if (typeof globalThis.DOMMatrix !== 'undefined') return;
  class DOMMatrixPolyfill {
    a = 1;
    b = 0;
    c = 0;
    d = 1;
    e = 0;
    f = 0;

    constructor(init?: string | number[]) {
      if (Array.isArray(init) && init.length >= 6) {
        [this.a, this.b, this.c, this.d, this.e, this.f] = init;
      }
    }

    multiply(): DOMMatrixPolyfill {
      return new DOMMatrixPolyfill();
    }

    translate(): DOMMatrixPolyfill {
      return new DOMMatrixPolyfill();
    }

    scale(): DOMMatrixPolyfill {
      return new DOMMatrixPolyfill();
    }

    inverse(): DOMMatrixPolyfill {
      return new DOMMatrixPolyfill();
    }

    transformPoint(point?: { x: number; y: number }): { x: number; y: number } {
      return { x: point?.x ?? 0, y: point?.y ?? 0 };
    }
  }
  globalThis.DOMMatrix = DOMMatrixPolyfill as unknown as typeof DOMMatrix;
}