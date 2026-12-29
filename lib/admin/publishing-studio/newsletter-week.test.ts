import assert from 'node:assert/strict';
import {
  isWeeklyNewsletterFingerprint,
  normalizeWeeklyNewsletterWeekFingerprint,
  weeklyNewsletterFingerprintForWeek,
} from '@/lib/admin/publishing-studio/newsletter-week';

assert.equal(normalizeWeeklyNewsletterWeekFingerprint('2026-W52'), 'weekly_newsletter:2026-W52');
assert.equal(weeklyNewsletterFingerprintForWeek('2026-W52'), 'weekly_newsletter:2026-W52');
assert.equal(isWeeklyNewsletterFingerprint('weekly_newsletter:2026-W52'), true);
assert.equal(isWeeklyNewsletterFingerprint('blog_approval_newsletter_week:2026-W52'), false);

console.log('lib/admin/publishing-studio/newsletter-week.test.ts: ok');