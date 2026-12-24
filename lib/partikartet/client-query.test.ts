import assert from 'node:assert/strict';
import {
  partikartetMainFilterQuery,
  partikartetMainApiSearchParams,
  partikartetPairApiSearchParams,
  partikartetPairDetailMatchesSelection,
} from '@/lib/partikartet/client-query';

{
  const base = new URLSearchParams('period=current_session&committee=FINANS');
  assert.equal(partikartetMainFilterQuery(base), 'period=current_session&committee=FINANS');

  const withUi = new URLSearchParams(base.toString());
  withUi.set('pairA', 'A');
  withUi.set('pairB', 'H');
  withUi.set('parti', 'SV');
  assert.equal(partikartetMainFilterQuery(withUi), 'period=current_session&committee=FINANS');

  const empty = new URLSearchParams();
  assert.equal(partikartetMainFilterQuery(empty), 'period=current_session');
}

{
  const main = 'period=current_session&topic=skatter';
  const pairParams = partikartetPairApiSearchParams(main, 'A', 'H');
  assert.equal(pairParams.get('pairA'), 'A');
  assert.equal(pairParams.get('pairB'), 'H');
  assert.equal(pairParams.get('topic'), 'skatter');
  assert.equal(partikartetMainApiSearchParams(main).get('pairA'), null);
}

assert.equal(partikartetPairDetailMatchesSelection({ partyA: 'A', partyB: 'H' }, 'H', 'A'), true);
assert.equal(partikartetPairDetailMatchesSelection({ partyA: 'A', partyB: 'H' }, 'A', 'H'), true);
assert.equal(partikartetPairDetailMatchesSelection({ partyA: 'A', partyB: 'H' }, 'A', 'SV'), false);

console.log('lib/partikartet/client-query.test.ts ok');