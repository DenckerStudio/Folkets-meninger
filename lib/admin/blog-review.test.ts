import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BLOG_DRAFT_REVIEW_LIST_QUERY,
  blogDraftReviewItemForReopen,
  filterBlogDraftReviewItems,
  mergeBlogDraftReviewItemAfterEdit,
  type BlogDraftReviewItem,
} from '@/lib/admin/blog-review';

const reviewSrc = readFileSync(join(process.cwd(), 'lib/admin/blog-review.ts'), 'utf8');
assert.match(reviewSrc, /draft:\s*true/);
assert.match(reviewSrc, /factReceipt/);
assert.deepEqual(BLOG_DRAFT_REVIEW_LIST_QUERY.draft, true);

const baseRow: BlogDraftReviewItem = {
  id: 'post-1',
  slug: 'gammel-slug',
  title: 'Gammel tittel',
  excerpt: 'Gammel ingress',
  bodyMarkdown: 'Gammel brødtekst',
  sources: [{ label: 'Kilde (nrk.no)', url: 'https://www.nrk.no/1' }],
  reviewState: 'til_vurdering',
  factReceipt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  expiredAt: null,
  restoredAt: null,
  payloadAdminUrl: 'https://cms.example.test/admin/collections/posts/post-1',
  categorySlug: null,
  argumentMap: null,
  isMilestone: false,
};

const saved = {
  id: 'post-1',
  title: 'Ny tittel',
  excerpt: 'Ny ingress',
  bodyMarkdown: 'Ny brødtekst etter lagring',
  sources: [{ label: 'Ny kilde (vg.no)', url: 'https://www.vg.no/1' }],
  updatedAt: '2026-02-01T12:00:00.000Z',
};

const merged = mergeBlogDraftReviewItemAfterEdit([baseRow], saved);
assert.equal(merged.length, 1);
assert.equal(merged[0]?.title, 'Ny tittel');
assert.equal(merged[0]?.bodyMarkdown, 'Ny brødtekst etter lagring');
assert.deepEqual(merged[0]?.sources, saved.sources);

const reopened = blogDraftReviewItemForReopen(merged, 'post-1');
assert.ok(reopened);
assert.equal(reopened.bodyMarkdown, 'Ny brødtekst etter lagring');
assert.equal(reopened.title, 'Ny tittel');

const withRejected = filterBlogDraftReviewItems(
  [
    { ...baseRow, id: 'a', reviewState: 'til_vurdering' },
    { ...baseRow, id: 'b', reviewState: 'avvist' },
  ],
  { includeAvvist: false },
);
assert.equal(withRejected.length, 1);
assert.equal(withRejected[0]?.id, 'a');
assert.equal(
  filterBlogDraftReviewItems(
    [
      { ...baseRow, id: 'a', reviewState: 'til_vurdering' },
      { ...baseRow, id: 'b', reviewState: 'avvist' },
    ],
    { includeAvvist: true },
  ).length,
  2,
);

const reviewUiSrc = readFileSync(
  join(process.cwd(), 'components/admin/blog-draft-review.tsx'),
  'utf8',
);
assert.match(reviewUiSrc, /saveSuccessUntilByDraftId/);
assert.match(reviewUiSrc, /key=\{draft\.id\}/);
assert.doesNotMatch(reviewUiSrc, /updatedAt \?\? ''\}/);

const panelSrc = readFileSync(join(process.cwd(), 'components/admin/blog-draft-edit-panel.tsx'), 'utf8');
assert.match(panelSrc, /lg:hidden/);
assert.match(panelSrc, /min-h-11/);
assert.doesNotMatch(panelSrc, /setSuccess\(/);
assert.match(panelSrc, /aria-live="polite"/);
assert.match(panelSrc, /isDirty \? 'Ulagrede endringer'/);

const globalsCss = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8');
assert.match(globalsCss, /--destructive-foreground:/);
assert.match(globalsCss, /--color-destructive-foreground:/);
assert.match(panelSrc, /Forkaste endringene/);
assert.match(reviewUiSrc, /Åpne i Payload/);
// The compact review list delegates evidence to the same component as the
// full approval pane. The original internal receipt must remain accessible.
assert.match(reviewUiSrc, /<BlogEvidenceReview compact/);
assert.match(reviewUiSrc, /parseEditorialFactReceipt\(draft\.factReceipt\)/);
assert.match(reviewUiSrc, /rawReceipt=\{draft\.factReceipt\}/);
const evidenceUiSrc = readFileSync(join(process.cwd(), 'components/admin/blog-evidence-review.tsx'), 'utf8');
assert.match(evidenceUiSrc, /Originalt grunnlagsnotat \(internt\)/);
assert.match(evidenceUiSrc, /\{rawReceipt\}/);
assert.match(evidenceUiSrc, /ikke en uavhengig faktasjekk/);

console.log('lib/admin/blog-review.test.ts ok');
