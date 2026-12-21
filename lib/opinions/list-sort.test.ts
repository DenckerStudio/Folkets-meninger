import assert from 'node:assert/strict';
import {
  countUserOpinionsByTopic,
  sortOpinionsWithSystemTapering,
  systemOpinionSortTier,
  USER_OPINIONS_BEFORE_SYSTEM_THRESHOLD,
} from '@/lib/opinions/list-sort';
import type { OpinionListItem } from '@/lib/opinions/types';
import { emptyStanceCounts } from '@/lib/opinions/labels';

function item(
  partial: Pick<OpinionListItem, 'id' | 'stortingetIssueId' | 'systemGenerated' | 'createdAt'> &
    Partial<Pick<OpinionListItem, 'counts'>>,
): OpinionListItem {
  return {
    title: partial.id,
    body: '',
    stance: 'blank',
    points: [],
    issueTitle: null,
    authorUserId: partial.systemGenerated ? null : 'user-1',
    authorName: null,
    authorInitials: partial.systemGenerated ? 'S' : '?',
    sourceLabel: partial.systemGenerated ? 'Oppsummert fra debatt på nett' : null,
    createdAt: partial.createdAt,
    stortingetIssueId: partial.stortingetIssueId,
    systemGenerated: partial.systemGenerated,
    counts: partial.counts ?? emptyStanceCounts(),
    id: partial.id,
  };
}

const counts = countUserOpinionsByTopic([
  item({ id: 'u1', stortingetIssueId: '100', systemGenerated: false, createdAt: '2026-01-01' }),
  item({ id: 's1', stortingetIssueId: '100', systemGenerated: true, createdAt: '2026-01-02' }),
]);
assert.equal(counts.get('100'), 1);

assert.equal(USER_OPINIONS_BEFORE_SYSTEM_THRESHOLD, 3);

// Tema med 0–2 brukerinnlegg: system først
for (const userCount of [0, 1, 2]) {
  const issueId = `sparse-${userCount}`;
  const users = Array.from({ length: userCount }, (_, i) =>
    item({
      id: `u-${userCount}-${i}`,
      stortingetIssueId: issueId,
      systemGenerated: false,
      createdAt: `2026-02-0${i + 1}T12:00:00Z`,
    }),
  );
  const systemOld = item({
    id: `s-old-${userCount}`,
    stortingetIssueId: issueId,
    systemGenerated: true,
    createdAt: '2026-01-01T12:00:00Z',
  });
  const systemNew = item({
    id: `s-new-${userCount}`,
    stortingetIssueId: issueId,
    systemGenerated: true,
    createdAt: '2026-03-01T12:00:00Z',
  });
  const sorted = sortOpinionsWithSystemTapering([...users, systemOld, systemNew], 'newest');
  const firstSystemIndex = sorted.findIndex((o) => o.systemGenerated);
  const firstUserIndex = sorted.findIndex((o) => !o.systemGenerated);
  if (userCount === 0) {
    assert.equal(firstSystemIndex, 0);
  } else {
    assert.ok(firstSystemIndex < firstUserIndex, `expected system before users for count ${userCount}`);
  }
  assert.equal(sorted[0]?.id, `s-new-${userCount}`, 'newest system first among system rows');
}

// Tema med 3+ brukerinnlegg: bruker først, system under
{
  const issueId = 'rich';
  const users = [1, 2, 3].map((n) =>
    item({
      id: `ru-${n}`,
      stortingetIssueId: issueId,
      systemGenerated: false,
      createdAt: `2026-02-${String(n).padStart(2, '0')}T12:00:00Z`,
    }),
  );
  const system = item({
    id: 'rs',
    stortingetIssueId: issueId,
    systemGenerated: true,
    createdAt: '2026-04-01T12:00:00Z',
  });
  const sorted = sortOpinionsWithSystemTapering([system, ...users], 'newest');
  assert.deepEqual(
    sorted.map((o) => o.id),
    ['ru-3', 'ru-2', 'ru-1', 'rs'],
  );
}

// Blandede temaer håndteres uavhengig
{
  const sparseSystem = item({
    id: 'sparse-sys',
    stortingetIssueId: 'sparse-mix',
    systemGenerated: true,
    createdAt: '2026-01-01T12:00:00Z',
  });
  const sparseUser = item({
    id: 'sparse-user',
    stortingetIssueId: 'sparse-mix',
    systemGenerated: false,
    createdAt: '2026-05-01T12:00:00Z',
  });
  const richUsers = [1, 2, 3].map((n) =>
    item({
      id: `rich-u-${n}`,
      stortingetIssueId: 'rich-mix',
      systemGenerated: false,
      createdAt: `2026-02-0${n}T12:00:00Z`,
    }),
  );
  const richSystem = item({
    id: 'rich-sys',
    stortingetIssueId: 'rich-mix',
    systemGenerated: true,
    createdAt: '2026-06-01T12:00:00Z',
  });
  const mixed = sortOpinionsWithSystemTapering(
    [richSystem, ...richUsers, sparseUser, sparseSystem],
    'newest',
  );
  const sparseSysIdx = mixed.findIndex((o) => o.id === 'sparse-sys');
  const sparseUserIdx = mixed.findIndex((o) => o.id === 'sparse-user');
  assert.ok(sparseSysIdx < sparseUserIdx, 'sparse topic lifts system above user');

  const richIds = mixed.filter((o) => o.stortingetIssueId === 'rich-mix').map((o) => o.id);
  assert.deepEqual(richIds, ['rich-u-3', 'rich-u-2', 'rich-u-1', 'rich-sys']);
}

{
  const map = countUserOpinionsByTopic([
    item({ id: 'a', stortingetIssueId: 'x', systemGenerated: true, createdAt: '' }),
    item({ id: 'b', stortingetIssueId: 'x', systemGenerated: false, createdAt: '' }),
  ]);
  assert.equal(systemOpinionSortTier(
    item({ id: 's', stortingetIssueId: 'x', systemGenerated: true, createdAt: '' }),
    map,
  ), -1);
}

console.log('lib/opinions/list-sort.test.ts ok');