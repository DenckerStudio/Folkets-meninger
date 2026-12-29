import assert from 'node:assert/strict';
import {
  canFoldBlogHoldingIntoWeeklyIngest,
  draftHasIngestedWeeklyContent,
  isOpenBlogApprovalHoldingTarget,
  isOpenWeeklyNewsletterTarget,
} from '@/lib/admin/publishing-studio/newsletter-draft-target';
import type { WeeklyNewsletterSources } from '@/lib/admin/publishing-studio/weekly-newsletter/types';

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
  isOpenBlogApprovalHoldingTarget({
    ...openBase,
    generationFingerprint: 'blog_approval_newsletter_week:2026-W01',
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
  canFoldBlogHoldingIntoWeeklyIngest({
    ...openBase,
    generationFingerprint: 'blog_approval_newsletter_week:2026-W01',
  }),
  true,
);

assert.equal(
  canFoldBlogHoldingIntoWeeklyIngest({
    ...openBase,
    generationFingerprint: 'blog_approval_newsletter_week:2026-W01',
    workflowStatus: 'godkjent',
  }),
  false,
);

const sourcesStub = { windowLabel: 'uke 1' } as WeeklyNewsletterSources;
assert.equal(draftHasIngestedWeeklyContent({ bodyHtml: '', weeklySources: sourcesStub }), true);
assert.equal(
  draftHasIngestedWeeklyContent({ bodyHtml: '<p>1. Ukens viktigste sak</p>', weeklySources: null }),
  true,
);
assert.equal(draftHasIngestedWeeklyContent({ bodyHtml: '<p>Kun blogg</p>', weeklySources: null }), false);

console.log('lib/admin/publishing-studio/newsletter-draft-target.test.ts: ok');