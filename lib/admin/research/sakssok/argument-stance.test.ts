import assert from 'node:assert/strict';
import {
  classifyCueArgumentStance,
  holderAppearsInSource,
  parseAiArgumentStance,
} from '@/lib/admin/research/sakssok/argument-stance';

assert.equal(parseAiArgumentStance('mot'), 'against');
assert.equal(parseAiArgumentStance('ukjent'), null);
assert.equal(parseAiArgumentStance(''), null);

assert.equal(
  classifyCueArgumentStance('Selvkjørende biler må reguleres strengt før de slipper ut i normal trafikk.'),
  'for',
);
assert.equal(
  classifyCueArgumentStance('Motstanderne advarer mot selvkjørende biler uten klare regler.'),
  'against',
);
assert.equal(classifyCueArgumentStance('Tesla FSD ble godkjent i EU i går.'), null);

assert.equal(holderAppearsInSource('Kari Nordmann (Ap)', 'Kari Nordmann (Ap) sa at'), true);
assert.equal(holderAppearsInSource('Fiktiv Person (H)', 'Ingen nevner denne personen.'), false);

console.log('lib/admin/research/sakssok/argument-stance.test.ts: ok');