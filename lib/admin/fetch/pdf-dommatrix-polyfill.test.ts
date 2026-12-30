import assert from 'node:assert/strict';
import { installPdfDomMatrixPolyfill } from '@/lib/admin/fetch/pdf-dommatrix-polyfill';

const prior = globalThis.DOMMatrix;
// @ts-expect-error test cleanup
delete globalThis.DOMMatrix;
installPdfDomMatrixPolyfill();
assert.equal(typeof globalThis.DOMMatrix, 'function');
const matrix = new DOMMatrix([1, 0, 0, 1, 2, 3]);
assert.equal(matrix.e, 2);
assert.equal(matrix.f, 3);
const point = matrix.transformPoint({ x: 1, y: 1 });
assert.equal(typeof point.x, 'number');
assert.equal(typeof point.y, 'number');
if (prior) {
  globalThis.DOMMatrix = prior;
}

console.log('pdf-dommatrix-polyfill.test.ts: ok');