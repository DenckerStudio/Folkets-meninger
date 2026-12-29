import assert from 'node:assert/strict';
import {
  rawItemsFromNewsletterDbRow,
  rowHasNullishItems,
} from '@/lib/admin/publishing-studio/newsletter-row-read';

const row = {
  id: '11111111-1111-4111-8111-111111111111',
  workflow_status: 'til_godkjenning',
  draft_name: 'Blogg — uke 2026-W01',
  subject: 'Test',
  preheader: '',
  intro_text: '',
  body_html: '',
  weekly_sources: null,
  items: [],
  scheduled_at: null,
  listmonk_campaign_ref: null,
  generation_fingerprint: 'blog_approval_newsletter_week:2026-W01',
  internal_fact_receipt: {},
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

assert.equal(rowHasNullishItems(row), false);
assert.deepEqual(rawItemsFromNewsletterDbRow(row), []);

const missingItems = { ...row, items: undefined };
assert.equal(rowHasNullishItems(missingItems), true);

console.log('lib/admin/publishing-studio/newsletter-row-read.test.ts: ok');