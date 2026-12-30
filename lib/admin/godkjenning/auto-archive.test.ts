import assert from 'node:assert/strict';
import {
  isWeeklyNewsletterFingerprint,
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
    { queuedAt: '2020-01-01T00:00:00.000Z', generationFingerprint: 'weekly_newsletter:2026-W01' },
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
      queuedAt: new Date(now.getTime() - 5 * 60 * 1000).toISOString(),
      autoSourceKind: 'blog_approval',
    },
    { now, archiveDays: 7 },
  ),
  'hurtigspor_hold',
);

assert.equal(
  shouldExcludeFromAutoArchive(
    baseItem,
    { queuedAt: '2020-01-01T00:00:00.000Z', workflowStatus: 'godkjent' },
    { now, archiveDays: 7 },
  ),
  'scheduled_or_approved',
);

console.log('lib/admin/godkjenning/auto-archive.test.ts: ok');