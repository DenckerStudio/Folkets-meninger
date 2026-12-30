import assert from 'node:assert/strict';
import { queryBestTourTarget } from './product-tour-target';

if (typeof document !== 'undefined') {
  document.body.innerHTML = `
    <a data-tour="meninger" style="display:none" href="#">hidden</a>
    <div data-tour="meninger" style="display:block;width:100px;height:40px">visible</div>
  `;
  const el = queryBestTourTarget('[data-tour="meninger"]');
  assert.ok(el);
  assert.equal(el?.textContent, 'visible');
}

console.log('product-tour-target.test.ts: ok');