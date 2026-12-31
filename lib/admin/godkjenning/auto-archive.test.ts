import assert from 'node:assert/strict';
import {
  isWeeklyNewsletterFingerprint,
  resolveAutoArchiveQueuedAt,
  shouldExcludeFromAutoArchive,
} from '@/lib/admin/godkjenning/auto-archive';
import type { EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';

const baseItem: EditorialQueueItem = {
  key: 'nyhetsbrev-utkast:abc',
  contentType: 'nyhetsbrev-utkast',
  contentId: 'abc',
  title: 'Uke',
  ingress: null,
  status: 'til_vurdering',
  statusLabel: 'Til godkjenning',
  updatedAt: '2020-01-01T00:00:00.000Z',
  calendarAt: '2020-01-01T00:00:00.000Z',
  sourceCount: 0,
  factReceiptReadiness: 'mangler',
  priority: 1,
  reviewHref: '/',
  hint: null,
};

const now = new Date('2026-01-10T00:00:00.000Z');

assert.equal(isWeeklyNewsletterFingerprint('weekly_newsletter:2026-W01'), true);

assert.equal(
  shouldExcludeFromAutoArchive(
    baseItem,
    { generationFingerprint: 'weekly_newsletter:2026-W01', updatedAt: '2020-01-01T00:00:00.000Z' },
    { now, archiveDays: 7 },
  ),
  'weekly_newsletter',
);

assert.equal(
  shouldExcludeFromAutoArchive(
    {
      ...baseItem,
      contentType: 'some-utkast',
      key: 'some-utkast:1',
    },
    {
      updatedAt: new Date(now.getTime() - 5 * 60 * 1000).toISOString(),
      autoSourceKind: 'blog_approval',
    },
    { now, archiveDays: 7 },
  ),
  'hurtigspor_hold',
);

assert.equal(
  shouldExcludeFromAutoArchive(
    baseItem,
    { updatedAt: '2020-01-01T00:00:00.000Z', workflowStatus: 'godkjent' },
    { now, archiveDays: 7 },
  ),
  'scheduled_or_approved',
);

assert.equal(
  shouldExcludeFromAutoArchive(
    baseItem,
    {
      updatedAt: '2020-01-01T00:00:00.000Z',
      scheduledAt: '2030-01-01T00:00:00.000Z',
    },
    { now, archiveDays: 7 },
  ),
  'future_scheduled',
);

assert.equal(
  shouldExcludeFromAutoArchive(
    baseItem,
    { updatedAt: '2020-01-01T00:00:00.000Z' },
    { now, archiveDays: 7, activeArchiveKeys: new Set([baseItem.key]) },
  ),
  'active_archive_row',
);

assert.equal(
  shouldExcludeFromAutoArchive(
    baseItem,
    { updatedAt: '2020-01-01T00:00:00.000Z' },
    { now, archiveDays: 7 },
  ),
  null,
);

assert.equal(
  shouldExcludeFromAutoArchive(
    baseItem,
    {
      createdAt: '2020-01-01T00:00:00.000Z',
      updatedAt: '2020-01-01T00:00:00.000Z',
      lastRestoredAt: '2026-01-09T12:00:00.000Z',
    },
    { now, archiveDays: 7 },
  ),
  'too_young',
);

assert.equal(
  resolveAutoArchiveQueuedAt(baseItem, {
    createdAt: '2020-01-01T00:00:00.000Z',
    updatedAt: '2025-06-01T00:00:00.000Z',
    lastRestoredAt: '2026-01-01T00:00:00.000Z',
  }),
  '2026-01-01T00:00:00.000Z',
);

console.log('lib/admin/godkjenning/auto-archive.test.ts: ok');