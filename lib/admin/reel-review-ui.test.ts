import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { adminReelDraftUrl, researchBriefOutputLink } from '@/lib/admin/research/labels';

const panelSrc = readFileSync(
  join(process.cwd(), 'components/admin/content-feedback-panel.tsx'),
  'utf8',
);
const godkjenningSrc = readFileSync(
  join(process.cwd(), 'apps/admin/app/dashboard/admin/godkjenning/admin-godkjenning-client.tsx'),
  'utf8',
);
const labelsSrc = readFileSync(join(process.cwd(), 'lib/admin/research/labels.ts'), 'utf8');

assert.match(panelSrc, /preview \? title : \(contentSubjectTitle \?\? title\)/);
assert.match(panelSrc, /\{preview\}/);
assert.doesNotMatch(godkjenningSrc, /ReelDraftReview/);
assert.match(godkjenningSrc, /GodkjenningReviewPane/);
assert.match(godkjenningSrc, /EditorialQueueSection/);
assert.match(godkjenningSrc, /router\.refresh\(\)/);
assert.doesNotMatch(labelsSrc, /Åpne Reel-utkast/);
assert.match(labelsSrc, /Åpne avstemningsutkast/);

assert.equal(adminReelDraftUrl('poll-1'), adminHubRoutes.godkjenning);
const reelLink = researchBriefOutputLink('reel', 'poll-9', 'done');
assert.ok(reelLink);
assert.equal(reelLink?.label, 'Åpne avstemningsutkast');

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