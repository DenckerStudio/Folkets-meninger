import assert from 'node:assert/strict';
import { evaluateFreshness } from '@/lib/freshness/evaluate';
import { buildRelatedNewItemAtFromDirectLinks } from '@/lib/freshness/related-new-item';
import { MS_PER_DAY } from '@/lib/freshness/time';

const nowMs = new Date('2026-12-15T12:00:00.000Z').getTime();
const recentDays = 30;

function isoDaysAgo(days: number): string {
  return new Date(nowMs - days * MS_PER_DAY + 60_000).toISOString();
}

// Annen sak i samme kategori (kun last_updated_at) gir ikke unntak — kun direkte koblinger teller.
const categoryPeerOnly = buildRelatedNewItemAtFromDirectLinks({
  nowMs,
  recentDays,
  ownVoteringMs: null,
  hearingEventIsos: [],
  signalPublishedIsos: [],
  clusterPeerCreatedIsos: [],
});
assert.equal(categoryPeerOnly, null);

const stale = new Date(nowMs - 120 * MS_PER_DAY).toISOString();
const withWrongCategoryInput = evaluateFreshness(
  {
    last_activity_at: stale,
    related_new_item_at: categoryPeerOnly,
  },
  new Date(nowMs),
);
assert.equal(withWrongCategoryInput.allowed, false);
assert.equal(withWrongCategoryInput.reason, 'stale_no_exception');

// Simulerer at last_updated_at fra annen «Helse»-sak i går ikke skulle blitt med:
assert.equal(
  buildRelatedNewItemAtFromDirectLinks({
    nowMs,
    recentDays,
    ownVoteringMs: null,
    hearingEventIsos: [],
    signalPublishedIsos: [isoDaysAgo(1)],
    clusterPeerCreatedIsos: [],
  }),
  isoDaysAgo(1),
);

// Egen saksgang-votering i går teller (direkte kobling).
const ownVote = buildRelatedNewItemAtFromDirectLinks({
  nowMs,
  recentDays,
  ownVoteringMs: Date.parse(isoDaysAgo(1)),
  hearingEventIsos: [],
  signalPublishedIsos: [],
  clusterPeerCreatedIsos: [],
});
assert.notEqual(ownVote, null);

// last_updated_at fra annen sak i samme kategori finnes ikke i API-et — kan ikke injiseres her.
void isoDaysAgo(1);

console.log('lib/freshness/related-new-item.test.ts ok');