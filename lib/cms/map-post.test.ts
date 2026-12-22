import assert from 'node:assert/strict';
import { mapPayloadPostToPublic, resolvePayloadPublishedAt } from '@/lib/cms/map-post';
import type { PayloadPost } from '@/lib/cms/types';
import { parseMarkdown } from '@/lib/chat/markdown';

assert.equal(
  resolvePayloadPublishedAt({
    publishedAt: '2026-01-10T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
  }),
  '2026-01-10T00:00:00.000Z',
);

assert.equal(
  resolvePayloadPublishedAt({
    publishedAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
  }),
  '2026-01-01T00:00:00.000Z',
);

const mapped = mapPayloadPostToPublic({
  id: '5',
  slug: 'test',
  title: 'T',
  excerpt: 'E',
  bodyMarkdown: 'body',
  publishedAt: null,
  createdAt: '2026-03-15T12:00:00.000Z',
} as PayloadPost);

assert.equal(mapped.published_at, '2026-03-15T12:00:00.000Z');
assert.deepEqual(mapped.sources, []);
assert.equal(mapped.argument_map, null);

const withSources = mapPayloadPostToPublic({
  id: '6',
  slug: 'kilde-test',
  title: 'T',
  excerpt: 'E',
  bodyMarkdown: 'body',
  sources: [{ label: 'Artikkel (nrk.no)', url: 'https://www.nrk.no/1' }],
} as PayloadPost);
assert.equal(withSources.sources.length, 1);
assert.equal(withSources.sources[0]?.index, 1);

const relatedIds = mapPayloadPostToPublic({
  id: '8',
  slug: 'relatert',
  title: 'T',
  excerpt: 'E',
  relatedSakIds: [{ id: '103102' }, { id: 'min-slug::200365' }],
  relatedHoringIds: [{ id: '10005964' }],
} as PayloadPost);
assert.deepEqual(relatedIds.related_sak_ids, ['103102', '200365']);
assert.deepEqual(relatedIds.related_horing_ids, ['10005964']);

const noBodyMarkdown = mapPayloadPostToPublic({
  id: '7',
  slug: 'uten-body',
  title: 'T',
  excerpt: 'E',
} as PayloadPost);
assert.equal(noBodyMarkdown.reading_time_minutes, 1);

const withArgumentMap = mapPayloadPostToPublic({
  id: '9',
  slug: 'kart',
  title: 'T',
  excerpt: 'E',
  bodyMarkdown: 'body',
  argumentMap: {
    theme: 'Test',
    week_start: '2026-12-08',
    arguments_for: [{ argument: 'Ja', count: 2, delta: 2 }],
    arguments_against: [],
    source_counts: { horingssvar: 0, stortinget: 1, rss: 0, kommentarer: 1 },
    generated_at: '2026-12-14T10:00:00.000Z',
  },
} as PayloadPost);
assert.equal(withArgumentMap.argument_map?.theme, 'Test');

const bodyMarkdown = `## Hva foreslås

Tekst her.

- Punkt A
- Punkt B`;

const mappedBlogBody = mapPayloadPostToPublic({
  id: '10',
  slug: 'markdown-body',
  title: 'T',
  excerpt: 'E',
  bodyMarkdown,
} as PayloadPost);

assert.equal(mappedBlogBody.body_md, bodyMarkdown, 'body_md beholder markdown-linjeskift');

const blocks = parseMarkdown(mappedBlogBody.body_md);
assert.ok(blocks.some((b) => b.type === 'heading' && b.level === 2));
assert.ok(blocks.some((b) => b.type === 'list' && !b.ordered));

const mappedWithModel = mapPayloadPostToPublic({
  id: '11',
  slug: 'markdown-model',
  title: 'T',
  excerpt: 'E',
  bodyMarkdown: `## Tittel\n\nTekst med qwen3.5 her.\n\n- Liste`,
} as PayloadPost);

assert.equal(mappedWithModel.body_md, '## Tittel\n\nTekst med her.\n\n- Liste');
const blocksAfterStrip = parseMarkdown(mappedWithModel.body_md);
assert.ok(blocksAfterStrip.some((b) => b.type === 'heading' && b.level === 2));
assert.ok(blocksAfterStrip.some((b) => b.type === 'list'));

const withInternalReview = mapPayloadPostToPublic({
  id: '12',
  slug: 'faktakvittering',
  title: 'T',
  excerpt: 'E',
  bodyMarkdown: 'body',
  review: {
    state: 'til_vurdering',
    note: 'Internt notat',
    factReceipt: 'Sjekket tall mot SSB — kun internt',
  },
} as PayloadPost);

assert.equal(
  (withInternalReview as Record<string, unknown>).factReceipt,
  undefined,
  'faktakvittering skal ikke eksponeres i offentlig blogg-post',
);
assert.equal(
  (withInternalReview as Record<string, unknown>).review,
  undefined,
  'review-felter skal ikke eksponeres i offentlig blogg-post',
);

console.log('lib/cms/map-post.test.ts ok');
