import assert from 'node:assert/strict';
import { osloReschedulePreservingTime } from '@/lib/admin/redaksjonell-kalender/reschedule-oslo';
import { mapLocalSomeDraftToCalendarItem } from '@/lib/admin/redaksjonell-kalender/normalize';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';

const now = new Date('2026-03-01T12:00:00.000Z');
const draft: SomeDraftRow = {
  id: '11111111-1111-4111-8111-111111111111',
  channel: 'bluesky',
  workflowStatus: 'scheduled',
  bodyText: 'Produksjonslignende SoMe-tekst for kalender.',
  linkUrl: 'https://www.folkets-meninger.no/blogg/eksempel',
  hashtags: ['folketsmeninger'],
  relatedKind: 'blog',
  relatedId: 'blog-1',
  relatedTitle: 'E2E-tema fra innsikt',
  scheduledAt: '2026-06-15T06:00:00.000Z',
  postizDraftRef: null,
  generationFingerprint: 'innsikt:theme:abc:some',
  autoSourceKind: 'editorial_insight',
  internalFactReceipt: { schema: 'fm-admin-editorial-insight-fact-receipt-v1' },
  updatedAt: '2026-05-01T08:00:00.000Z',
  createdAt: '2026-05-01T08:00:00.000Z',
};

const item = mapLocalSomeDraftToCalendarItem(draft, now);
assert.ok(item);
assert.equal(item?.id, `some:local:${draft.id}`);

const moved = osloReschedulePreservingTime('2026-07-20', draft.scheduledAt, 8);
assert.equal(moved.ok, true);
if (moved.ok) {
  assert.notEqual(moved.iso, draft.scheduledAt);
  assert.equal(moved.iso.slice(0, 10), '2026-07-20');
  assert.equal(moved.iso.slice(11, 19), draft.scheduledAt?.slice(11, 19));
}

console.log('lib/admin/redaksjonell-kalender/local-drafts-calendar.test.ts: ok');