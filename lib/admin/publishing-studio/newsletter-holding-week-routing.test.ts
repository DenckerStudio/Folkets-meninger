import assert from 'node:assert/strict';
import {
  isPastWeeklyNewsletterBlogHoldingCutoffOslo,
  nextIsoWeekKeyAfter,
  shouldRouteBlogApprovalToNextWeekHolding,
} from '@/lib/admin/publishing-studio/newsletter-holding-week-routing';

assert.equal(nextIsoWeekKeyAfter('2026-W53'), '2027-W01');

assert.equal(
  shouldRouteBlogApprovalToNextWeekHolding({
    weeklyDraftExists: false,
    weeklyDraftOpen: false,
  }),
  false,
);

assert.equal(
  shouldRouteBlogApprovalToNextWeekHolding({
    weeklyDraftExists: true,
    weeklyDraftOpen: false,
  }),
  true,
);

assert.equal(
  isPastWeeklyNewsletterBlogHoldingCutoffOslo(new Date('2026-06-19T08:00:00+02:00')),
  false,
);
assert.equal(
  isPastWeeklyNewsletterBlogHoldingCutoffOslo(new Date('2026-06-19T10:00:00+02:00')),
  true,
);

console.log('lib/admin/publishing-studio/newsletter-holding-week-routing.test.ts: ok');