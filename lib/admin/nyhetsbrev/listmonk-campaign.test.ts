import assert from 'node:assert/strict';

import { buildListmonkCampaignUpdatePayload } from '@/lib/admin/nyhetsbrev/listmonk-campaign';
import { LISTMONK_NEWSLETTER_TEMPLATE_ID } from '@/lib/admin/nyhetsbrev/listmonk-config';

assert.equal(LISTMONK_NEWSLETTER_TEMPLATE_ID, 1);

const payload = buildListmonkCampaignUpdatePayload(
  {
    name: 'Uke 52',
    subject: 'Test',
    bodyHtml: '<p>Hei</p>',
    sendAtIso: '2027-01-02T14:00:00+01:00',
  },
  { listIds: [3, 7], fromEmail: 'nyhetsbrev@folkets-meninger.no' },
);

assert.deepEqual(payload.lists, [3, 7]);
assert.equal(payload.template_id, 1);
assert.equal(payload.content_type, 'html');
assert.equal(payload.type, 'regular');
assert.equal(payload.from_email, 'nyhetsbrev@folkets-meninger.no');
assert.equal(payload.send_at, '2027-01-02T14:00:00+01:00');

console.log('lib/admin/nyhetsbrev/listmonk-campaign.test.ts: ok');