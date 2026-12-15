import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  STORTINGET_REP_VOTE_CODE,
  stortingetRepVoteIsFor,
  stortingetRepVoteIsMot,
} from '@/lib/stortinget-voteringskode';
import { aggregatePartyStancesFromVoteringRows } from '@/lib/stortinget-votering-rag';
import { parseStortingetRepresentantVoteCode } from '@/lib/politiker-profile-stemmer-model';

test('STORTINGET_REP_VOTE_CODE matches Stortinget API', () => {
  assert.equal(STORTINGET_REP_VOTE_CODE.ikke_tilstede, 1);
  assert.equal(STORTINGET_REP_VOTE_CODE.for, 2);
  assert.equal(STORTINGET_REP_VOTE_CODE.mot, 3);
});

test('parseStortingetRepresentantVoteCode maps for/mot/ikke_tilstede', () => {
  assert.equal(parseStortingetRepresentantVoteCode(2), 'for');
  assert.equal(parseStortingetRepresentantVoteCode(3), 'mot');
  assert.equal(parseStortingetRepresentantVoteCode(1), 'ikke_tilstede');
  assert.equal(parseStortingetRepresentantVoteCode(0), 'ikke_tilstede');
});

test('aggregatePartyStancesFromVoteringRows ignores ikke_tilstede (kode 1)', () => {
  const rows = [
    { partiId: 'A', votering: STORTINGET_REP_VOTE_CODE.for },
    { partiId: 'A', votering: STORTINGET_REP_VOTE_CODE.for },
    { partiId: 'A', votering: STORTINGET_REP_VOTE_CODE.ikke_tilstede },
    { partiId: 'B', votering: STORTINGET_REP_VOTE_CODE.mot },
    { partiId: 'B', votering: STORTINGET_REP_VOTE_CODE.ikke_tilstede },
    { partiId: 'C', votering: STORTINGET_REP_VOTE_CODE.ikke_tilstede },
  ];
  const stances = aggregatePartyStancesFromVoteringRows(rows);
  assert.equal(stances.A, 'for');
  assert.equal(stances.B, 'mot');
  assert.equal(stances.C, undefined);
  assert.equal(stortingetRepVoteIsFor(1), false);
  assert.equal(stortingetRepVoteIsMot(1), false);
});