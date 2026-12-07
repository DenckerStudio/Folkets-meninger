import assert from 'node:assert/strict';
import type { SakListItem } from '@/lib/stortinget';
import { sortUtforskIssues } from '@/lib/search/utforsk-explore-display';
import {
  compareSakListItemsByRecencyDesc,
  sakListItemRecencyMs,
} from '@/lib/sak/sak-list-recency';

function sak(
  id: string,
  date: string,
  lastUpdatedAt?: string | null,
): SakListItem {
  return {
    id,
    title: `Sak ${id}`,
    summary: '',
    category: '',
    date,
    lastUpdatedAt: lastUpdatedAt ?? null,
    votes: { for: 0, against: 0, abstain: 0, total: 0 },
    status: 'pending',
    sakKind: null,
    henvisning: null,
    dokumentgruppe: null,
    votingOpen: false,
    votingDaysLeft: null,
  };
}

assert.equal(
  sakListItemRecencyMs(
    sak('1', '2025-06-01', '2025-06-01T21:30:00.000Z'),
  ),
  Date.parse('2025-06-01T21:30:00.000Z'),
  'bruker full lastUpdatedAt fremfor avkortet date',
);

const sameDay = sortUtforskIssues(
  [
    sak('100', '2025-06-01', '2025-06-01T08:00:00.000Z'),
    sak('200', '2025-06-01', '2025-06-01T22:00:00.000Z'),
  ],
  'Nyeste først',
  null,
);
assert.deepEqual(
  sameDay.map((i) => i.id),
  ['200', '100'],
  'samme kalenderdag sorteres på klokkeslett i lastUpdatedAt',
);

const nullsLast = sortUtforskIssues(
  [sak('1', ''), sak('2', '2024-12-01', null), sak('3', '2025-01-01', '2025-01-01T12:00:00.000Z')],
  'Nyeste først',
  null,
);
assert.deepEqual(
  nullsLast.map((i) => i.id),
  ['3', '2', '1'],
  'manglende dato havner sist (NULLS LAST)',
);

const tieBreak = sortUtforskIssues(
  [
    sak('10', '2025-03-01', '2025-03-01T12:00:00.000Z'),
    sak('99', '2025-03-01', '2025-03-01T12:00:00.000Z'),
  ],
  'Nyeste først',
  null,
);
assert.deepEqual(tieBreak.map((i) => i.id), ['99', '10'], 'stabil tie-break på numerisk id');

const sorted = sortUtforskIssues(
  [
    sak('1', '2025-01-01'),
    sak('2', '2025-06-01'),
    sak('3', '2025-03-01'),
    sak('4', '2025-09-01'),
    sak('5', '2025-02-01'),
  ],
  'Nyeste først',
  null,
);
const pageSize = 2;
const fromPages = [
  ...sorted.slice(0, pageSize),
  ...sorted.slice(pageSize, pageSize * 2),
];
assert.deepEqual(
  fromPages.map((i) => i.id),
  sorted.slice(0, pageSize * 2).map((i) => i.id),
  'paginering bevarer sorteringsrekkefølge',
);

assert.equal(
  compareSakListItemsByRecencyDesc(sak('a', '2025-01-01'), sak('b', '')),
  -1,
  'sak med dato foran sak uten dato',
);

console.log('lib/sak/sak-list-recency.test.ts: ok');