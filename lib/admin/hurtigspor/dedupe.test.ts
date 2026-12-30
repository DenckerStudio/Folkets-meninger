import assert from 'node:assert/strict';
import { buildHurtigsporDedupeKey, shouldSkipAsDuplicate } from '@/lib/admin/hurtigspor/dedupe';
import type { HurtigsporSourceDocument } from '@/lib/admin/hurtigspor/types';

const base: HurtigsporSourceDocument = {
  schema: 'fm-hurtigspor-source-v1',
  sourceKind: 'regjeringen_rss',
  sourceUrl: 'https://example.com/a',
  title: 'Våpen blir hovedregel for politiet',
  bodyText: 'politiloven 1. januar 2027',
  publishedAtIso: null,
  detectedAtIso: '2026-12-30T07:54:00.000Z',
  eventKind: 'lov_ikrafttredelse',
  facts: {
    ikraftDato: '1. januar 2027',
    actor: 'regjering',
    voteResult: null,
    lawRef: 'politiloven',
    stortingSakId: null,
  },
};

const key = buildHurtigsporDedupeKey(base);
assert.match(key, /politiloven/);
assert.equal(shouldSkipAsDuplicate({ dedupeKey: key, existingKeys: new Set([key]) }), true);

console.log('lib/admin/hurtigspor/dedupe.test.ts: ok');