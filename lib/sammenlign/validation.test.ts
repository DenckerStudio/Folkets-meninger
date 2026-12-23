import assert from 'node:assert/strict';
import {
  normalizeSammenlignIds,
  parseSammenlignSearchParams,
  validateEntityIds,
} from '@/lib/sammenlign/validation';

assert.deepEqual(normalizeSammenlignIds('partier', ['AP', 'ap', 'H']), ['A', 'H']);
assert.deepEqual(normalizeSammenlignIds('politikere', ['jgs', 'JGS']), ['JGS']);

const partierValid = validateEntityIds('partier', ['AP', 'H']);
assert.equal(partierValid.ok, true);
if (partierValid.ok) {
  assert.deepEqual(partierValid.ids, ['A', 'H']);
}
assert.equal(validateEntityIds('partier', ['XX']).ok, false);
assert.equal(validateEntityIds('politikere', ['JGS', 'GEIRAJ']).ok, true);
assert.equal(validateEntityIds('politikere', ['../bad']).ok, false);

const valid = parseSammenlignSearchParams(
  new URLSearchParams('mode=partier&ids=AP,H'),
);
assert.equal(valid.ok, true);
if (valid.ok) {
  assert.equal(valid.mode, 'partier');
  assert.deepEqual(valid.ids, ['A', 'H']);
}

const invalid = parseSammenlignSearchParams(new URLSearchParams('mode=partier&ids=AP'));
assert.equal(invalid.ok, false);

console.log('lib/sammenlign/validation.test.ts ok');