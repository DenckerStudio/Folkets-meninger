import assert from 'node:assert/strict';
import type { ChangelogEntry } from '@/lib/appens-fremtid/constants';
import {
  buildMergedChangelogDraft,
  changelogPrNumbers,
  isUnpublishedChangelogEntry,
} from '@/lib/appens-fremtid/changelog-workflow';

const base: ChangelogEntry = {
  id: '1',
  title: 'Første',
  body: 'Tekst én.',
  createdAt: '2026-01-01T00:00:00.000Z',
  publishedAt: null,
  publicationStatus: 'draft',
  sourcePr: 10,
  sourcePrNumbers: null,
  sourcePrMergedAt: '2026-01-02T00:00:00.000Z',
  ingestSource: 'pr_field',
  reviewNote: null,
  prUrl: null,
  adminEditedAt: null,
  postponedUntil: null,
};

const second: ChangelogEntry = {
  ...base,
  id: '2',
  title: 'Andre',
  body: 'Tekst to.',
  sourcePr: 20,
  sourcePrMergedAt: '2026-01-03T00:00:00.000Z',
  publicationStatus: 'postponed',
};

assert.equal(isUnpublishedChangelogEntry(base), true);
assert.equal(isUnpublishedChangelogEntry({ ...base, publicationStatus: 'published', publishedAt: 'x' }), false);
assert.deepEqual(changelogPrNumbers({ ...base, sourcePrNumbers: [30] }), [10, 30]);

const merged = buildMergedChangelogDraft([base, second]);
assert.equal(merged.title, 'Andre');
assert.equal(merged.body, 'Tekst to.\n\nTekst én.');

console.log('appens-fremtid/changelog-workflow.test.ts: ok');