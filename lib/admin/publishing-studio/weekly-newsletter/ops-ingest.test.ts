import assert from 'node:assert/strict';
import {
  normalizeWeeklyNewsletterWeekFingerprint,
} from '@/lib/admin/publishing-studio/service';
import { weeklyNewsletterOpsIngestSchema } from '@/lib/admin/publishing-studio/schemas';

assert.equal(normalizeWeeklyNewsletterWeekFingerprint('2026-W52'), 'weekly_newsletter:2026-W52');
assert.equal(
  normalizeWeeklyNewsletterWeekFingerprint('weekly_newsletter:2026-W52'),
  'weekly_newsletter:2026-W52',
);

const validBody = {
  name: 'Ukentlig n8n',
  subject: 'Ukens oppdatering',
  preheader: 'Kort',
  body_html: '<section><p>Minimum HTML-lengde for validering i testene.</p></section>',
  weekly_sources: { windowLabel: 'uke 52' },
  internal_fact_receipt: { sources: [{ title: 'Test' }] },
  week_key: '2026-W52',
};

assert.equal(weeklyNewsletterOpsIngestSchema.safeParse(validBody).success, true);
assert.equal(weeklyNewsletterOpsIngestSchema.safeParse({ ...validBody, week_key: 'ab' }).success, false);

console.log('lib/admin/publishing-studio/weekly-newsletter/ops-ingest.test.ts: ok');