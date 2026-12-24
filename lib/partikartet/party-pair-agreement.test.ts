import assert from 'node:assert/strict';
import {
  accumulatePartyPairFromStances,
  assertMatrixSymmetric,
  canonicalPairKey,
  createEmptyPartyPairMatrix,
  getPartyPairStats,
  partyPairAgreementPercent,
  rankPartyNeighbours,
  stancesForPartiesFromRows,
  toPartyPairCell,
} from '@/lib/partikartet/party-pair-agreement';
import { SAMMENLIGN_MIN_COMPARABLE_PERCENT } from '@/lib/sammenlign/agreement';

const PARTIES = ['A', 'H', 'FrP'] as const;

function rowsForStances(stances: Record<string, 'for' | 'mot'>) {
  return Object.entries(stances).map(([partiId, vote]) => ({
    votering: vote === 'for' ? 2 : 3,
    representant: { parti: { id: partiId } },
  }));
}

// Symmetric keys
assert.equal(canonicalPairKey('H', 'A'), 'A:H');
assert.equal(canonicalPairKey('A', 'H'), 'A:H');

const matrix = createEmptyPartyPairMatrix();
accumulatePartyPairFromStances(matrix, { A: 'for', H: 'for', FrP: 'mot' }, PARTIES);
accumulatePartyPairFromStances(matrix, { A: 'for', H: 'mot', FrP: 'mot' }, PARTIES);
accumulatePartyPairFromStances(matrix, { A: 'mot', H: 'mot', FrP: 'for' }, PARTIES);

assertMatrixSymmetric(matrix, PARTIES);

const ah = getPartyPairStats(matrix, 'A', 'H');
assert.equal(ah.comparable, 3);
assert.equal(ah.agree, 2);

const aFrp = getPartyPairStats(matrix, 'A', 'FrP');
assert.equal(aFrp.comparable, 3);
assert.equal(aFrp.agree, 0);

// Absence: missing party line skips votering
const matrix2 = createEmptyPartyPairMatrix();
accumulatePartyPairFromStances(matrix2, { A: 'for', H: 'for' }, PARTIES);
assert.equal(getPartyPairStats(matrix2, 'A', 'FrP').comparable, 0);

// Split party vote — majority mot when tie mot >= for
const splitRows = [
  { votering: 2, representant: { parti: { id: 'A' } } },
  { votering: 3, representant: { parti: { id: 'A' } } },
];
const splitStance = stancesForPartiesFromRows(splitRows, ['A']);
assert.equal(splitStance.A, 'mot');

// Small sample — percent suppressed below minimum
const small = toPartyPairCell({ comparable: SAMMENLIGN_MIN_COMPARABLE_PERCENT - 1, agree: 0 });
assert.equal(small.agreementPercent, null);
const enough = toPartyPairCell({ comparable: SAMMENLIGN_MIN_COMPARABLE_PERCENT, agree: 2 });
assert.equal(enough.agreementPercent, Math.round((2 / SAMMENLIGN_MIN_COMPARABLE_PERCENT) * 100));

const { allies, opposites } = rankPartyNeighbours(matrix, 'A', PARTIES);
assert.equal(allies[0]?.partyId, 'H');
assert.equal(opposites[0]?.partyId, 'FrP');

// Tie agreement on two comparable votes
const matrixTie = createEmptyPartyPairMatrix();
accumulatePartyPairFromStances(matrixTie, { A: 'for', H: 'for', FrP: 'mot' }, ['A', 'H']);
accumulatePartyPairFromStances(matrixTie, { A: 'mot', H: 'mot', FrP: 'for' }, ['A', 'H']);
const tieStats = getPartyPairStats(matrixTie, 'A', 'H');
assert.equal(tieStats.comparable, 2);
assert.equal(tieStats.agree, 2);
assert.equal(partyPairAgreementPercent(tieStats), null);

console.log('lib/partikartet/party-pair-agreement.test.ts ok');