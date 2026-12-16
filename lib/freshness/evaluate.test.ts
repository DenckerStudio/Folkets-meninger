import assert from 'node:assert/strict';
import { DEFAULT_FRESHNESS_CONFIG } from '@/lib/freshness/config';
import { evaluateFreshness } from '@/lib/freshness/evaluate';
import { MS_PER_DAY } from '@/lib/freshness/time';

const now = new Date('2026-12-15T12:00:00.000Z');

function isoDaysAgo(days: number): string {
  return new Date(now.getTime() - days * MS_PER_DAY - 1_000).toISOString();
}

function isoDaysAgoExact(days: number): string {
  return new Date(now.getTime() - days * MS_PER_DAY).toISOString();
}

function isoDaysAgoRecent(days: number): string {
  return new Date(now.getTime() - days * MS_PER_DAY + 60_000).toISOString();
}

// Grenser: eldre enn staleDays = ikke tillatt uten unntak
const fresh89 = evaluateFreshness({ last_activity_at: isoDaysAgoRecent(89) }, now);
assert.equal(fresh89.allowed, true);
assert.equal(fresh89.reason, 'fresh');

const at90 = evaluateFreshness({ last_activity_at: isoDaysAgoExact(90) }, now);
assert.equal(at90.allowed, true);
assert.equal(at90.reason, 'fresh');

const stale91 = evaluateFreshness({ last_activity_at: isoDaysAgo(91) }, now);
assert.equal(stale91.allowed, false);
assert.equal(stale91.reason, 'stale_no_exception');

const customStale = evaluateFreshness(
  { last_activity_at: isoDaysAgo(10) },
  now,
  { staleDays: 7, recentDays: 30 },
);
assert.equal(customStale.allowed, false);
assert.equal(customStale.reason, 'stale_no_exception');

const related = evaluateFreshness(
  {
    last_activity_at: isoDaysAgo(120),
    related_new_item_at: isoDaysAgoRecent(5),
  },
  now,
);
assert.equal(related.allowed, true);
assert.equal(related.reason, 'exception_new_related_item');
assert.equal(related.exception, 'new_related_item');

const research = evaluateFreshness(
  {
    last_activity_at: isoDaysAgo(200),
    passes_research_threshold: true,
  },
  now,
);
assert.equal(research.allowed, true);
assert.equal(research.reason, 'exception_research_threshold');

const opinion = evaluateFreshness(
  {
    last_activity_at: isoDaysAgo(100),
    latest_opinion_at: isoDaysAgoRecent(2),
  },
  now,
);
assert.equal(opinion.allowed, true);
assert.equal(opinion.reason, 'exception_recent_opinion');

const oldRelated = evaluateFreshness(
  {
    last_activity_at: isoDaysAgo(100),
    related_new_item_at: isoDaysAgo(40),
  },
  now,
  DEFAULT_FRESHNESS_CONFIG,
);
assert.equal(oldRelated.allowed, false);

const customRecent = evaluateFreshness(
  {
    last_activity_at: isoDaysAgo(50),
    latest_opinion_at: isoDaysAgoRecent(8),
  },
  now,
  { staleDays: 30, recentDays: 7 },
);
assert.equal(customRecent.allowed, false);

console.log('lib/freshness/evaluate.test.ts ok');