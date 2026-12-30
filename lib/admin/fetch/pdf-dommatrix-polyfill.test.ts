import assert from 'node:assert/strict';
import { installPdfDomMatrixPolyfill } from '@/lib/admin/fetch/pdf-dommatrix-polyfill';

const prior = globalThis.DOMMatrix;
// @ts-expect-error test cleanup
delete globalThis.DOMMatrix;
installPdfDomMatrixPolyfill();
assert.equal(typeof globalThis.DOMMatrix, 'function');
const matrix = new DOMMatrix();
assert.equal(typeof matrix.transformPoint, 'function');
if (prior) {
  globalThis.DOMMatrix = prior;
}

console.log('pdf-dommatrix-polyfill.test.ts: ok');