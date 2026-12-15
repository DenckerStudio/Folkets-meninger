import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const previewSrc = readFileSync(
  join(process.cwd(), 'components/admin/reel-content-preview.tsx'),
  'utf8',
);
const reviewSrc = readFileSync(
  join(process.cwd(), 'components/admin/reel-draft-review.tsx'),
  'utf8',
);
const panelSrc = readFileSync(
  join(process.cwd(), 'components/admin/content-feedback-panel.tsx'),
  'utf8',
);
const reelsSrc = readFileSync(
  join(process.cwd(), 'apps/admin/app/dashboard/admin/reels/admin-reels-client.tsx'),
  'utf8',
);
const vurderSrc = readFileSync(
  join(process.cwd(), 'apps/admin/app/dashboard/admin/vurder/admin-vurder-client.tsx'),
  'utf8',
);

assert.match(previewSrc, /Tittel/);
assert.match(previewSrc, /Beskrivelse/);
assert.match(previewSrc, /Kilder/);
assert.match(previewSrc, /neutralSummary/);
assert.match(previewSrc, /listReelPollSourceLinks/);
assert.match(reviewSrc, /preview=\{<ReelContentPreview poll=\{reviewed\.poll\} \/>\}/);
assert.match(reviewSrc, /setReviewed\(\{/);
assert.match(panelSrc, /preview \? title : \(contentSubjectTitle \?\? title\)/);
assert.match(panelSrc, /\{preview\}/);
assert.doesNotMatch(reelsSrc, /ContentFeedbackPanel/);
assert.doesNotMatch(reelsSrc, /patchPoll/);
assert.match(vurderSrc, /ReelDraftReview/);
assert.match(vurderSrc, /BlogDraftReview/);
assert.match(vurderSrc, /AiSummaryReview/);
assert.match(vurderSrc, /role="tablist"/);
assert.match(reviewSrc, /DraftReviewQueueToggle/);
assert.match(reviewSrc, /DraftExpiryBadge/);
assert.match(reviewSrc, /UtenKontekstBadge/);
assert.match(reviewSrc, /isPollDraftUtenKontekst/);
assert.doesNotMatch(reviewSrc, />\s*Publiser\s*</);
assert.doesNotMatch(reviewSrc, /publishErrors/);
assert.match(reviewSrc, /VURDER_REELS_QUEUE_INTRO/);
assert.match(reviewSrc, /routes\.avstemninger/);
assert.match(reviewSrc, /getUtenKontekstPrefixNoticeMessage/);
assert.match(reviewSrc, /role="note"/);
assert.match(reviewSrc, /Gjenopprett/);

assert.match(reelsSrc, /STATUS_PILL_DISMISS_BUTTON/);
assert.match(reelsSrc, /h-6 w-6 shrink-0 items-center justify-center rounded-full/);
assert.match(reelsSrc, /after:-inset-2\.5 after:content-\[""\]/);
assert.match(reelsSrc, /aria-label="Lukk status"/);
assert.doesNotMatch(reelsSrc, /pr-10/);
assert.doesNotMatch(reelsSrc, /absolute right-0 top-1\/2 inline-flex h-11 w-11/);

const utenKontekstBadgeSrc = readFileSync(
  join(process.cwd(), 'components/admin/uten-kontekst-badge.tsx'),
  'utf8',
);
assert.match(utenKontekstBadgeSrc, /Uten kontekst/);
assert.match(utenKontekstBadgeSrc, /InfoTooltip/);
assert.match(utenKontekstBadgeSrc, /AlertTriangle/);
assert.match(utenKontekstBadgeSrc, /sr-only/);
assert.match(utenKontekstBadgeSrc, /border-amber/);
assert.doesNotMatch(utenKontekstBadgeSrc, /bg-amber-500\/15/);

const blogReviewSrc = readFileSync(
  join(process.cwd(), 'components/admin/blog-draft-review.tsx'),
  'utf8',
);
assert.match(blogReviewSrc, /DraftReviewQueueToggle/);
assert.match(blogReviewSrc, /Utløpte/);

const queueToggleSrc = readFileSync(
  join(process.cwd(), 'components/admin/draft-review-queue-toggle.tsx'),
  'utf8',
);
const badgeSrc = readFileSync(
  join(process.cwd(), 'components/admin/draft-expiry-badge.tsx'),
  'utf8',
);
assert.match(queueToggleSrc, /aria-pressed=\{selected\}/);
assert.match(queueToggleSrc, /role="group"/);
assert.match(queueToggleSrc, /aria-label="Velg kø"/);
assert.doesNotMatch(queueToggleSrc, /role="tab"/);
assert.doesNotMatch(queueToggleSrc, /role="tablist"/);
assert.doesNotMatch(badgeSrc, /min-h-\[2\.75rem\]/);
assert.match(badgeSrc, /rounded-full/);

console.log('admin/reel-review-ui.test.ts: ok');
