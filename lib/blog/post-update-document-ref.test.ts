import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  documentReferencesCanonicallyEqual,
  extractDocumentReferenceTokens,
  findTrustedDocumentRefsInText,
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

console.log('post-update-document-ref.test.ts: ok');