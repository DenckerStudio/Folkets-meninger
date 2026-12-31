import assert from 'node:assert/strict';
import {
  listAutoArchiveCandidates,
  shouldExcludeFromAutoArchive,
} from '@/lib/admin/godkjenning/auto-archive';
import type { EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';

const item: EditorialQueueItem = {
  key: 'sammendrag:old',
  contentType: 'sammendrag',
  contentId: 'old',
  title: 'Gammelt',
  ingress: null,
  status: 'ny',
  statusLabel: 'Til vurdering',
  updatedAt: '2018-01-01T00:00:00.000Z',
  calendarAt: '2018-01-01T00:00:00.000Z',
  sourceCount: 0,
  factReceiptReadiness: 'mangler',
  priority: 1,
  reviewHref: '/',
  hint: null,
};

const now = new Date('2026-01-15T00:00:00.000Z');
const archiveDays = 7;

const wouldArchive = shouldExcludeFromAutoArchive(
  item,
  { updatedAt: '2018-01-01T00:00:00.000Z' },
  { now, archiveDays },
);
assert.equal(wouldArchive, null);

const afterRestore = shouldExcludeFromAutoArchive(
  item,
  {
    updatedAt: '2018-01-01T00:00:00.000Z',
    lastRestoredAt: '2026-01-14T00:00:00.000Z',
  },
  { now, archiveDays },
);
assert.equal(afterRestore, 'too_young');

const candidates = listAutoArchiveCandidates(
  [
    {
      item,
      meta: {
        updatedAt: '2018-01-01T00:00:00.000Z',
        lastRestoredAt: '2026-01-14T00:00:00.000Z',
      },
    },
  ],
  { now, archiveDays },
);
assert.equal(candidates.length, 0);

console.log('lib/admin/godkjenning/auto-archive-restore.test.ts: ok');