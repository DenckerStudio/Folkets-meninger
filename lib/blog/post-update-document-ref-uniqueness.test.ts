import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  documentReferencesCanonicallyEqual,
  parseCanonicalDocumentRef,
} from '@/lib/blog/post-update-document-ref';
import {
  buildDocumentRefSakIndexFromStortingetSaker,
  documentRefRequiresSakConfirmation,
  isDocumentRefDistinguishingForPost,
  isDocumentRefGloballyUnique,
} from '@/lib/blog/post-update-document-ref-uniqueness';

const rows = JSON.parse(
  readFileSync(
    join(process.cwd(), 'lib/blog/fixtures/stortinget-saker-2026-ls-index.json'),
    'utf8',
  ),
) as Array<{ id: number; henvisning: string }>;

const index = buildDocumentRefSakIndexFromStortingetSaker(rows);

const prop41Ls = parseCanonicalDocumentRef('Prop. 41 LS (2026-2027)');
const prop41L = parseCanonicalDocumentRef('Prop. 41 L (2026-2027)');
assert.ok(prop41Ls && prop41L);
assert.equal(prop41Ls.suffix, 'LS');
assert.equal(prop41L.suffix, 'L');
assert.ok(!documentReferencesCanonicallyEqual('Prop. 41 LS (2026-2027)', 'Prop. 41 L (2026-2027)'));

assert.equal(documentRefRequiresSakConfirmation(index, 'Prop. 1 LS (2026-2027)'), true);
assert.equal(documentRefRequiresSakConfirmation(index, 'Prop. 3 LS (2026-2027)'), true);
assert.equal(isDocumentRefGloballyUnique(index, 'Prop. 10 L (2026-2027)'), true);
assert.equal(
  isDocumentRefDistinguishingForPost({
    index,
    documentRef: 'Prop. 10 L (2026-2027)',
    postSakIds: ['200132'],
  }),
  true,
);
assert.equal(
  isDocumentRefDistinguishingForPost({
    index,
    documentRef: 'Prop. 1 LS (2026-2027)',
    postSakIds: ['200450'],
  }),
  false,
);

console.log('post-update-document-ref-uniqueness.test.ts: ok');