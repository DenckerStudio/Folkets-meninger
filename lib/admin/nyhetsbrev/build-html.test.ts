import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  nyhetsbrevBlockHasRenderableContent,
  nyhetsbrevFilterRenderableBlocks,
  nyhetsbrevHasAnyRenderableContentSection,
  renderNyhetsbrevBodyHtml,
} from '@/lib/admin/nyhetsbrev/build-html';
import type { NyhetsbrevBlockMeta, NyhetsbrevDraftItem } from '@/lib/admin/nyhetsbrev/types';

const blocks: NyhetsbrevBlockMeta[] = [
  { id: 'blogg', title: 'Ukens blogginnlegg', itemIds: ['blog:1'] },
  { id: 'avstemninger', title: 'Nye og aktive avstemninger', itemIds: [] },
  { id: 'stortinget', title: 'Viktige saker og voteringer på Stortinget', itemIds: [] },
  { id: 'tall', title: 'Tall for uka', itemIds: ['stats:week'] },
];

const items: NyhetsbrevDraftItem[] = [
  {
    id: 'blog:1',
    kind: 'blog',
    blockId: 'blogg',
    title: 'Blogg A',
    url: 'https://www.folkets-meninger.no/blogg/a',
    teaser: 'Kort teaser',
    eventDate: '1. januar 2027',
  },
  {
    id: 'stats:week',
    kind: 'stats',
    blockId: 'tall',
    title: 'Tall for uka',
    url: '',
    teaser: '3 nye brukere og 10 avgitte stemmer i perioden.',
  },
];

assert.equal(nyhetsbrevBlockHasRenderableContent(blocks[1]!, items), false);
assert.equal(nyhetsbrevBlockHasRenderableContent(blocks[0]!, items), true);
const filtered = nyhetsbrevFilterRenderableBlocks(blocks, items);
assert.deepEqual(
  filtered.map((b) => b.id),
  ['blogg', 'tall'],
);
assert.equal(nyhetsbrevHasAnyRenderableContentSection(blocks, items), true);

const htmlWithContent = renderNyhetsbrevBodyHtml({
  introText: 'Hei!',
  blocks,
  items,
});
assert.match(htmlWithContent, /Hei!/);
assert.match(htmlWithContent, /Ukens blogginnlegg/);
assert.match(htmlWithContent, /Blogg A/);
assert.match(htmlWithContent, /Tall for uka/);
assert.doesNotMatch(htmlWithContent, /Viktige saker og voteringer/);
assert.doesNotMatch(htmlWithContent, /Nye og aktive avstemninger/);

const emptyPollOnly: NyhetsbrevDraftItem[] = [];
const emptyBlocks = blocks.map((b) => ({ ...b, itemIds: [] as string[] }));
const statsNoTeaser: NyhetsbrevDraftItem[] = [
  {
    id: 'stats:week',
    kind: 'stats',
    blockId: 'tall',
    title: 'Tall for uka',
    url: '',
    teaser: '   ',
  },
];
assert.equal(nyhetsbrevHasAnyRenderableContentSection(emptyBlocks, statsNoTeaser), false);

const hollowHtml = renderNyhetsbrevBodyHtml({
  introText: '',
  blocks: emptyBlocks,
  items: statsNoTeaser,
});
assert.doesNotMatch(hollowHtml, /<h2/);
assert.match(hollowHtml, /Du mottar dette fordi du er påmeldt/);

const snapshotHtml = renderNyhetsbrevBodyHtml({
  introText: 'Fast intro.',
  blocks,
  items,
});
const snapshotDigest = createHash('sha256')
  .update(snapshotHtml.replace(/\s+/g, ' ').trim())
  .digest('hex');
assert.equal(
  snapshotDigest,
  '9bed0bbfdf46d30112bfcd4c1f55b59e38492f540fd30b1778b75300622b806b',
  'expected nyhetsbrev HTML snapshot digest',
);

console.log('lib/admin/nyhetsbrev/build-html.test.ts: ok');