import assert from 'node:assert/strict';
import {
  isNewsletterDraftUnscheduledOpen,
  isOpenWeeklyNewsletterTarget,
} from '@/lib/admin/publishing-studio/newsletter-draft-target';

const openBase = {
  workflowStatus: 'til_godkjenning',
  listmonkCampaignRef: null,
  scheduledAt: null,
  bodyHtml: '',
  weeklySources: null,
};

assert.equal(
  isOpenWeeklyNewsletterTarget({
    ...openBase,
    generationFingerprint: 'weekly_newsletter:2026-W01',
  }),
  true,
);

assert.equal(
  isOpenWeeklyNewsletterTarget({
    ...openBase,
    generationFingerprint: 'blog_approval_newsletter_week:2026-W01',
  }),
  false,
);

assert.equal(
  isNewsletterDraftUnscheduledOpen({
    ...openBase,
    generationFingerprint: 'weekly_newsletter:2026-W01',
    workflowStatus: 'godkjent',
  }),
  false,
);

assert.equal(
  isNewsletterDraftUnscheduledOpen({
    ...openBase,
    generationFingerprint: 'weekly_newsletter:2026-W01',
    listmonkCampaignRef: 'lm-123',
  }),
  false,
);

console.log('lib/admin/publishing-studio/newsletter-draft-target.test.ts: ok');