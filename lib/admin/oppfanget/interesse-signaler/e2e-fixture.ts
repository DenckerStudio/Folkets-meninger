import { aggregateInteresseSignaler } from '@/lib/admin/oppfanget/interesse-signaler/aggregate';
import type { InteresseAggregatRow } from '@/lib/admin/oppfanget/interesse-signaler/types';
import { formatMediumDateTime } from '@/lib/format/date';

export function buildOppfangetInteresseE2ePayload() {
  const now = Date.now();
  const latestAt = new Date(now - 2 * 3_600_000).toISOString();
  const priorAt = new Date(now - 26 * 3_600_000).toISOString();
  const latestKey = latestAt.slice(0, 16);
  const priorKey = priorAt.slice(0, 16);

  const rows: InteresseAggregatRow[] = [
    {
      n8nId: 'e2e-1',
      createdAt: latestAt,
      updatedAt: latestAt,
      runKey: latestKey,
      runAt: latestAt,
      kind: 'topic',
      topic: 'E2E-test tema',
      blueskyPosts: 12,
      blueskyEngagement: 90,
      newsItems: 3,
      newsSources: 2,
      interestScore: 55,
      aiGroup: 'E2E-test tema',
      aiOk: true,
      rank: 1,
      windowHours: 48,
      signalNote: 'Interessesignal, ikke offentlig mening',
    },
    {
      n8nId: 'e2e-2',
      createdAt: priorAt,
      updatedAt: priorAt,
      runKey: priorKey,
      runAt: priorAt,
      kind: 'topic',
      topic: 'E2E-test tema',
      blueskyPosts: 8,
      blueskyEngagement: 40,
      newsItems: 1,
      newsSources: 1,
      interestScore: 40,
      aiGroup: null,
      aiOk: true,
      rank: 1,
      windowHours: 48,
      signalNote: 'Interessesignal, ikke offentlig mening',
    },
  ];

  return aggregateInteresseSignaler(rows, {
    rowCount: rows.length,
    limit: 250,
    hasNextCursor: false,
  }, {
    formatOslo: (iso) => formatMediumDateTime(iso),
    nowMs: now,
  });
}