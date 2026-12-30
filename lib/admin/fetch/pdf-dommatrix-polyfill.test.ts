import assert from 'node:assert/strict';
import { ensurePdfDomMatrixPolyfill } from '@/lib/admin/fetch/pdf-dommatrix-polyfill';

async function run(): Promise<void> {
  const prior = globalThis.DOMMatrix;
  // @ts-expect-error test cleanup
  delete globalThis.DOMMatrix;
  const ok = await ensurePdfDomMatrixPolyfill();
  assert.ok(ok);
  assert.equal(typeof globalThis.DOMMatrix, 'function');
  const matrix = new DOMMatrix([1, 0, 0, 1, 2, 3]);
  assert.equal(matrix.e, 2);
  assert.equal(matrix.f, 3);
  const point = matrix.transformPoint({ x: 1, y: 1 });
  assert.equal(point.x, 3);
  assert.equal(point.y, 4);
  if (prior) {
    globalThis.DOMMatrix = prior;
  }
  console.log('pdf-dommatrix-polyfill.test.ts: ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});