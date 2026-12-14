import assert from 'node:assert/strict';
import { DATA_CONTROLLER } from './controller';

assert.equal('privacyEmail' in DATA_CONTROLLER, false);
assert.ok(
  DATA_CONTROLLER.privacyContactPath.includes('/innspill'),
  'privacy contact path should point at innspill',
);
assert.ok(
  DATA_CONTROLLER.privacyContactPath.includes('kategori=personvern'),
  'privacy contact path should preselect personvern category',
);

console.log('legal/controller tests passed');