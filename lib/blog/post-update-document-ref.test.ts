import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  canonicalDocumentRefKey,
  documentReferencesCanonicallyEqual,
  extractDocumentReferenceTokens,
  findTrustedDocumentRefsInText,
  parseCanonicalDocumentRef,
  stripDocumentReferencesForNumberCheck,
} from '@/lib/blog/post-update-document-ref';

assert.ok(
  documentReferencesCanonicallyEqual(
    'Prop. 10 L (2026-2027)',
    'Prop. 10 L (2026&#x2013;2027)',
  ),
);

const fixture = readFileSync(
  join(process.cwd(), 'lib/blog/fixtures/regjeringen-prop-10-l-snippet.html'),
  'utf8',
);
const refs = extractDocumentReferenceTokens(fixture);
assert.ok(refs.some((r) => documentReferencesCanonicallyEqual(r, 'Prop. 10 L (2026-2027)')));

const trusted = ['Prop. 10 L (2026–2027)'];
const matched = findTrustedDocumentRefsInText(
  'Regjeringen oppsummerte Prop. 10 L (2026&#x2013;2027) i dag.',
  trusted,
);
assert.equal(matched.length, 1);

const dokA = parseCanonicalDocumentRef('Dokument 8:95 S (2025-2026)');
const dokB = parseCanonicalDocumentRef('Dokument 8:95 S (2026-2027)');
assert.ok(dokA && dokB);
assert.notEqual(canonicalDocumentRefKey(dokA), canonicalDocumentRefKey(dokB));
assert.equal(
  findTrustedDocumentRefsInText('Se Dokument 8:95 S', ['Dokument 8:95 S (2026-2027)']).length,
  0,
);

const strippedPoison = stripDocumentReferencesForNumberCheck(
  'Prop. 1 S ga 999999 kroner (2026-2027)',
);
assert.match(strippedPoison, /999999/);

const strippedDok8 = stripDocumentReferencesForNumberCheck(
  'Dokument 8:316 (2025-2026) ble behandlet.',
);
assert.doesNotMatch(strippedDok8, /Dokument\s*8/i);

console.log('post-update-document-ref.test.ts: ok');