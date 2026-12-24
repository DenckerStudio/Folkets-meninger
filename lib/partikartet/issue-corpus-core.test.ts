import assert from 'node:assert/strict';
import {
  issueActivityAnchorMs,
  issueLikelyHasPartyVote,
  issueMatchesFilters,
  issueMatchesTopic,
  mapDetailToIssueRefCore,
  topicNavnListeFromDetail,
} from '@/lib/partikartet/issue-corpus-core';
import type { PartikartetFilters } from '@/lib/partikartet/filters';
import type { StortingetSakDetail } from '@/lib/stortinget';

const NOW_MS = Date.parse('2026-06-01T12:00:00.000Z');
const TWELVE_MONTHS_AGO_MS = NOW_MS - 365 * 24 * 60 * 60 * 1000;

function filters(partial: Partial<PartikartetFilters>): PartikartetFilters {
  return {
    period: 'all',
    sessionId: null,
    committee: null,
    topic: null,
    ...partial,
  };
}

const statsbudsjettDetail: StortingetSakDetail = {
  id: 103200,
  tittel: 'Statsbudsjettet 2027',
  sak_sesjon: '2025-2026',
  komite: { navn: 'Finanskomiteen' },
  emne_liste: [
    { navn: 'Arbeidsliv', er_hovedemne: false },
    { navn: 'Statsbudsjettet', er_hovedemne: true },
  ],
  saksgang: {
    saksgang_steg_liste: [
      {
        navn: 'Vedtak',
        saksgang_hendelse_liste: [{ id: 'VEDTAK', dato: '01.12.2025' }],
      },
    ],
  },
};

assert.deepEqual(topicNavnListeFromDetail(statsbudsjettDetail), ['Statsbudsjettet']);
assert.equal(issueLikelyHasPartyVote(statsbudsjettDetail, NOW_MS), true);
assert.equal(issueLikelyHasPartyVote(null, NOW_MS), false);

const ref = mapDetailToIssueRefCore('103200', 'Statsbudsjettet 2027', statsbudsjettDetail);
assert.equal(ref.komiteNavn, 'Finanskomiteen');
assert.ok(issueMatchesTopic(ref, 'Statsbudsjettet'));
assert.ok(!issueMatchesTopic(ref, 'Arbeidsliv'));

const lastYearVoteMs = issueActivityAnchorMs(statsbudsjettDetail, null, NOW_MS);
assert.ok(lastYearVoteMs != null);
assert.ok(lastYearVoteMs >= TWELVE_MONTHS_AGO_MS);

const in12m = issueMatchesFilters(ref, filters({ period: 'last_12_months' }), {
  twelveMonthsAgoMs: TWELVE_MONTHS_AGO_MS,
  nowMs: NOW_MS,
  activityAnchorMs: lastYearVoteMs,
});
assert.equal(in12m, true);

const oldDetail: StortingetSakDetail = {
  ...statsbudsjettDetail,
  saksgang: {
    saksgang_steg_liste: [
      {
        navn: 'Vedtak',
        saksgang_hendelse_liste: [{ id: 'VEDTAK', dato: '01.01.2020' }],
      },
    ],
  },
};
const oldMs = issueActivityAnchorMs(oldDetail, null, NOW_MS);
assert.ok(oldMs != null && oldMs < TWELVE_MONTHS_AGO_MS);
assert.equal(
  issueMatchesFilters(ref, filters({ period: 'last_12_months' }), {
    twelveMonthsAgoMs: TWELVE_MONTHS_AGO_MS,
    nowMs: NOW_MS,
    activityAnchorMs: oldMs,
  }),
  false,
);

assert.equal(
  issueMatchesFilters(ref, filters({ topic: 'Statsbudsjettet' }), {
    twelveMonthsAgoMs: TWELVE_MONTHS_AGO_MS,
    nowMs: NOW_MS,
    activityAnchorMs: lastYearVoteMs,
  }),
  true,
);

assert.equal(
  issueMatchesFilters(ref, filters({ topic: 'Helsevesen' }), {
    twelveMonthsAgoMs: TWELVE_MONTHS_AGO_MS,
    nowMs: NOW_MS,
    activityAnchorMs: lastYearVoteMs,
  }),
  false,
);

console.log('lib/partikartet/issue-corpus-core.test.ts ok');