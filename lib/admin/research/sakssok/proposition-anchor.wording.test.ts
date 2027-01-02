import assert from 'node:assert/strict';
import { propositionPreservesUserWording } from '@/lib/admin/research/sakssok/proposition-anchor';

assert.equal(
  propositionPreservesUserWording('Bør kilometerbaserte bompenger innføres?', 'bompenger'),
  false,
);
assert.equal(propositionPreservesUserWording('Bør bompenger økes i Norge?', 'bompenger'), true);

console.log('proposition-anchor.wording.test.ts: ok');