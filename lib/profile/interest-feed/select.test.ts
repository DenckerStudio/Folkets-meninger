import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isEligibleInterestFeedCase,
  recencyTimestamp,
  selectInterestFeedIssues,
  hasInterestSelections,
} from '@/lib/profile/interest-feed/select';
import { issueMatchesInterests, matchedThemesForIssue } from '@/lib/profile/interest-feed/match';
import type { InterestFeedIssueRow } from '@/lib/profile/interest-feed/types';

const now = Date.parse('2026-12-15T12:00:00.000Z');

function issue(partial: Partial<InterestFeedIssueRow> & { id: string }): InterestFeedIssueRow {
  return {
    id: partial.id,
    title: partial.title ?? `Sak ${partial.id}`,
    category: partial.category ?? null,
    aiLabels: partial.aiLabels ?? [],
    firstSeenAt: partial.firstSeenAt ?? null,
    lastUpdatedAt: partial.lastUpdatedAt ?? null,
    status: partial.status ?? 'pending',
    ferdigbehandlet: partial.ferdigbehandlet ?? false,
    summary: partial.summary ?? null,
  };
}

test('issueMatchesInterests matches category or overlapping labels', () => {
  const row = issue({ id: '1', category: 'Transport', aiLabels: ['Bompenger'] });
  assert.equal(issueMatchesInterests(row, ['Justis'], ['Bompenger']), true);
  assert.equal(issueMatchesInterests(row, ['Transport'], []), true);
  assert.equal(issueMatchesInterests(row, ['Helse og omsorg'], ['Skatt']), false);
});

test('matchedThemesForIssue lists only subscribed hits', () => {
  const row = issue({ id: '1', category: 'Transport', aiLabels: ['Bompenger', 'Kvartal'] });
  assert.deepEqual(matchedThemesForIssue(row, ['Transport'], ['Bompenger']), ['Bompenger', 'Transport']);
});

test('isEligibleInterestFeedCase rejects finished and very old cases', () => {
  const fresh = issue({
    id: 'a',
    lastUpdatedAt: '2026-12-10T00:00:00.000Z',
  });
  assert.equal(isEligibleInterestFeedCase(fresh, now), true);

  const closed = issue({
    id: 'b',
    status: 'closed',
    lastUpdatedAt: '2026-12-10T00:00:00.000Z',
  });
  assert.equal(isEligibleInterestFeedCase(closed, now), false);

  const old = issue({
    id: 'c',
    lastUpdatedAt: '2026-10-01T00:00:00.000Z',
  });
  assert.equal(isEligibleInterestFeedCase(old, now), false);
});

test('recencyTimestamp prefers the newest of first seen and last updated', () => {
  const row = issue({
    id: '1',
    firstSeenAt: '2026-12-01T00:00:00.000Z',
    lastUpdatedAt: '2026-12-14T00:00:00.000Z',
  });
  assert.equal(recencyTimestamp(row), Date.parse('2026-12-14T00:00:00.000Z'));
});

test('selectInterestFeedIssues ranks new and discussed sections independently', (t) => {
  t.mock.method(Date, 'now', () => now);
  const issues = [
    issue({
      id: 'newer',
      category: 'Transport',
      firstSeenAt: '2026-12-14T00:00:00.000Z',
      lastUpdatedAt: '2026-12-14T00:00:00.000Z',
    }),
    issue({
      id: 'older',
      category: 'Transport',
      firstSeenAt: '2026-12-01T00:00:00.000Z',
      lastUpdatedAt: '2026-12-02T00:00:00.000Z',
    }),
    issue({
      id: 'quiet',
      category: 'Transport',
      firstSeenAt: '2026-12-10T00:00:00.000Z',
      lastUpdatedAt: '2026-12-10T00:00:00.000Z',
    }),
  ];

  const { newItems, discussedItems } = selectInterestFeedIssues({
    issues,
    categories: ['Transport'],
    labels: [],
    activityAtByIssueId: {
      older: '2026-12-15T10:00:00.000Z',
      quiet: '2026-12-11T00:00:00.000Z',
    },
    debateTitleByIssueId: {
      older: 'Kort debattoppsummering',
    },
  });

  assert.deepEqual(
    newItems.map((item) => item.issueId),
    ['newer', 'quiet', 'older'],
  );
  assert.deepEqual(
    discussedItems.map((item) => item.issueId),
    ['older', 'quiet'],
  );
  assert.equal(discussedItems[0]?.debateHeadline, 'Kort debattoppsummering');
});

test('hasInterestSelections requires a non-empty category or label', () => {
  assert.equal(hasInterestSelections([], []), false);
  assert.equal(hasInterestSelections(['Transport'], []), true);
  assert.equal(hasInterestSelections([], ['  ']), false);
});