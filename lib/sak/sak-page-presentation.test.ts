import assert from 'node:assert/strict';
import { getSakPageTypeLabel } from './sak-page-presentation';

// Verified matching ID and type in official JSON/XML responses for current session:
// https://data.stortinget.no/eksport/sak?sakid=200533 (budsjett / JSON 1)
// https://data.stortinget.no/eksport/sak?sakid=200614 (alminneligsak / JSON 2)
// https://data.stortinget.no/eksport/sak?sakid=200606 (lovsak / JSON 3)
// https://data.stortinget.no/eksport/sak?sakid=200608 (lovsak / JSON 3)
assert.equal(getSakPageTypeLabel(1), 'Budsjettsak');
assert.equal(getSakPageTypeLabel(2), 'Alminnelig sak');
assert.equal(getSakPageTypeLabel(3), 'Lovsak');
for (const value of [0, 4, 5, 9, -1, null, undefined, '3', NaN]) {
  assert.equal(getSakPageTypeLabel(value), null);
}
console.log('sak-page-presentation.test.ts: ok');
