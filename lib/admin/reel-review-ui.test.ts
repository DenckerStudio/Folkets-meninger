import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const previewSrc = readFileSync(
  join(process.cwd(), 'components/admin/reel-content-preview.tsx'),
  'utf8',
);
const panelSrc = readFileSync(
  join(process.cwd(), 'components/admin/content-feedback-panel.tsx'),
  'utf8',
);
const godkjenningSrc = readFileSync(
  join(process.cwd(), 'apps/admin/app/dashboard/admin/godkjenning/admin-godkjenning-client.tsx'),
  'utf8',
);

assert.match(previewSrc, /Tittel/);
assert.match(previewSrc, /Beskrivelse/);
assert.match(previewSrc, /Kilder/);
assert.match(previewSrc, /neutralSummary/);
assert.match(previewSrc, /listReelPollSourceLinks/);
assert.match(panelSrc, /preview \? title : \(contentSubjectTitle \?\? title\)/);
assert.match(panelSrc, /\{preview\}/);
assert.doesNotMatch(godkjenningSrc, /ReelDraftReview/);
assert.match(godkjenningSrc, /GodkjenningReviewPane/);
assert.match(godkjenningSrc, /EditorialQueueSection/);
assert.match(godkjenningSrc, /router\.refresh\(\)/);

const blogReviewSrc = readFileSync(
  join(process.cwd(), 'components/admin/blog-draft-review.tsx'),
  'utf8',
);
assert.match(blogReviewSrc, /DraftReviewQueueToggle/);
assert.match(blogReviewSrc, /Utløpte/);
assert.match(blogReviewSrc, /DraftExpiryBadge/);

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

console.log('admin/reel-review-ui.test.ts: ok');