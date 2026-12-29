import assert from 'node:assert/strict';
import {
  dedupeHitsByNormalizedTitle,
  normalizeTitleForDedup,
} from '@/lib/admin/research/fagmedier/title-dedupe';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

assert.equal(
  normalizeTitleForDedup('Tesla FSD: Vegvesenet sier nei'),
  normalizeTitleForDedup('TESLA FSD – Vegvesenet sier nei'),
);

const a: SakssokSourceHit = {
  id: 'a',
  title: 'Tesla FSD godkjenning',
  url: 'https://www.tu.no/artikkel-a',
  domain: 'tu.no',
  snippet: 'kort',
  publishedAt: '2025-01-01',
  sourceType: 'fagmedium',
  bodyText: 'lang tekst fra TU',
};

const b: SakssokSourceHit = {
  ...a,
  id: 'b',
  url: 'https://www.digi.no/artikkel-b',
  domain: 'digi.no',
  snippet: 'kort',
  bodyText: 'kort',
};

const deduped = dedupeHitsByNormalizedTitle([a, b]);
assert.equal(deduped.length, 1);
assert.equal(deduped[0]?.url, a.url);

console.log('lib/admin/research/fagmedier/title-dedupe.test.ts: ok');