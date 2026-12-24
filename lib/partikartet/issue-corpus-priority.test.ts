import assert from 'node:assert/strict';
import {
  issueActivityAnchorMs,
  issueLikelyHasPartyVote,
} from '@/lib/partikartet/issue-corpus-core';
import type { StortingetSakDetail } from '@/lib/stortinget';

const NOW_MS = Date.parse('2026-06-01T12:00:00.000Z');

const withVote: StortingetSakDetail = {
  id: 1,
  saksgang: {
    saksgang_steg_liste: [
      {
        navn: 'Vedtak',
        saksgang_hendelse_liste: [{ id: 'VEDTAK', dato: '01.12.2025' }],
      },
    ],
  },
};

const withoutVote: StortingetSakDetail = {
  id: 2,
  sist_oppdatert_dato: '/Date(1792439825558+0200)/',
};

type Sortable = { id: string; detail: StortingetSakDetail | null };

function sortIssues(items: Sortable[]): Sortable[] {
  return [...items].sort((a, b) => {
    const voteSignalA = issueLikelyHasPartyVote(a.detail, NOW_MS) ? 1 : 0;
    const voteSignalB = issueLikelyHasPartyVote(b.detail, NOW_MS) ? 1 : 0;
    if (voteSignalB !== voteSignalA) return voteSignalB - voteSignalA;
    const anchorA = issueActivityAnchorMs(a.detail, null, NOW_MS) ?? 0;
    const anchorB = issueActivityAnchorMs(b.detail, null, NOW_MS) ?? 0;
    return anchorB - anchorA;
  });
}

assert.equal(issueLikelyHasPartyVote(withVote, NOW_MS), true);
assert.equal(issueLikelyHasPartyVote(withoutVote, NOW_MS), false);

const sorted = sortIssues([
  { id: 'a', detail: withoutVote },
  { id: 'b', detail: withVote },
  { id: 'c', detail: withoutVote },
]);

assert.deepEqual(
  sorted.map((row) => row.id),
  ['b', 'a', 'c'],
  'issues with vote signal should sort ahead of vote-less issues',
);

console.log('lib/partikartet/issue-corpus-priority.test.ts ok');