import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  documentReferencesCanonicallyEqual,
  parseCanonicalDocumentRef,
} from '@/lib/blog/post-update-document-ref';
import {
  buildDocumentRefSakIndexFromStortingetSaker,
  collectDocumentRefVerificationSessionIds,
  documentRefRequiresSakConfirmation,
  isDocumentRefDistinguishingForPost,
  isDocumentRefGloballyUnique,
  loadDocumentRefSakIndexForVerification,
  mergeDocumentRefSakIndexes,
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

const unique2025 = JSON.parse(
  readFileSync(
    join(process.cwd(), 'lib/blog/fixtures/stortinget-saker-2025-2026-unique.json'),
    'utf8',
  ),
) as Array<{ id: number; henvisning: string }>;
const merged = mergeDocumentRefSakIndexes(
  buildDocumentRefSakIndexFromStortingetSaker(unique2025),
  buildDocumentRefSakIndexFromStortingetSaker([]),
);
assert.equal(isDocumentRefGloballyUnique(merged, 'Prop. 88 L (2025-2026)'), true);
assert.equal(
  isDocumentRefDistinguishingForPost({
    index: merged,
    documentRef: 'Prop. 88 L (2025-2026)',
    postSakIds: ['190001'],
  }),
  true,
);

const sessions = collectDocumentRefVerificationSessionIds({
  activeSessionId: '2025-2026',
  latestSessionId: '2026-2027',
  textBundles: ['Prop. 88 L (2025-2026) ble vedtatt.'],
});
assert.ok(sessions.includes('2025-2026'));
assert.ok(sessions.includes('2026-2027'));

const sessionsFromOldDefault = collectDocumentRefVerificationSessionIds({
  activeSessionId: '2025-2026',
  latestSessionId: '2026-2027',
  textBundles: [],
});
assert.ok(sessionsFromOldDefault.includes('2026-2027'));

void (async () => {
  const loaded = await loadDocumentRefSakIndexForVerification({
    sessionIds: ['2026-2027', '2025-2026'],
    fetchSakerForSession: async (sesjonId) => {
      if (sesjonId === '2025-2026') return unique2025;
      return rows;
    },
  });
  assert.equal(loaded.indexTrust, 'full');
  assert.equal(isDocumentRefGloballyUnique(loaded, 'Prop. 88 L (2025-2026)'), true);

  const failed = await loadDocumentRefSakIndexForVerification({
    sessionIds: ['2026-2027', '2025-2026'],
    fetchSakerForSession: async (sesjonId) => {
      if (sesjonId === '2025-2026') throw new Error('nettverk');
      return rows;
    },
  });
  assert.equal(failed.indexTrust, 'partial');
  assert.equal(documentRefRequiresSakConfirmation(failed, 'Prop. 10 L (2026-2027)'), true);

  const overCap = await loadDocumentRefSakIndexForVerification({
    sessionIds: ['2020-2021', '2021-2022', '2022-2023', '2023-2024', '2024-2025', '2025-2026', '2026-2027', '2027-2028', '2028-2029'],
    maxSessions: 8,
    fetchSakerForSession: async () => rows,
  });
  assert.equal(overCap.indexTrust, 'partial');

  console.log('post-update-document-ref-uniqueness.test.ts: ok');
})();