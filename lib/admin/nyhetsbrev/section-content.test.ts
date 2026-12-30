import assert from 'node:assert/strict';
import {
  NYHETSBREV_EMPTY_SECTIONS_WARNING,
  nyhetsbrevHasAnyRenderableContentSection,
} from '@/lib/admin/nyhetsbrev/section-content';
import type { NyhetsbrevBlockMeta, NyhetsbrevDraftItem } from '@/lib/admin/nyhetsbrev/types';

const allBlocks: NyhetsbrevBlockMeta[] = [
  { id: 'blogg', title: 'Ukens blogginnlegg', itemIds: [] },
  { id: 'avstemninger', title: 'Nye og aktive avstemninger', itemIds: [] },
  { id: 'stortinget', title: 'Viktige saker og voteringer på Stortinget', itemIds: [] },
  { id: 'tall', title: 'Tall for uka', itemIds: ['stats:week'] },
];

assert.match(NYHETSBREV_EMPTY_SECTIONS_WARNING, /Ingen innholdsseksjoner/);

assert.equal(
  nyhetsbrevHasAnyRenderableContentSection(allBlocks, []),
  false,
);

const withStats: NyhetsbrevDraftItem[] = [
  {
    id: 'stats:week',
    kind: 'stats',
    blockId: 'tall',
    title: 'Tall for uka',
    url: '',
    teaser: '0 nye brukere og 0 avgitte stemmer i perioden.',
  },
];
assert.equal(nyhetsbrevHasAnyRenderableContentSection(allBlocks, withStats), true);

console.log('lib/admin/nyhetsbrev/section-content.test.ts: ok');