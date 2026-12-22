import assert from 'node:assert/strict';
import { filterTverrsokHitsByKind } from '@/lib/search/tverrsok-kind-filter';
import type { TverrsokPublicHit } from '@/lib/meilisearch/types';

const hits: TverrsokPublicHit[] = [
  {
    id: '1',
    kind: 'sak',
    title: 'A',
    excerpt: '',
    href: '/a',
    sourceLabel: 'Sak',
  },
  {
    id: '2',
    kind: 'blogg',
    title: 'B',
    excerpt: '',
    href: '/b',
    sourceLabel: 'Blogg',
  },
];

assert.equal(filterTverrsokHitsByKind(hits, 'all').length, 2);
assert.equal(filterTverrsokHitsByKind(hits, 'sak').length, 1);
assert.equal(filterTverrsokHitsByKind(hits, 'sak')[0]?.kind, 'sak');

console.log('lib/search/tverrsok-kind-filter.test.ts ok');