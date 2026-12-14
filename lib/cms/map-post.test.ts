import assert from 'node:assert/strict';
import { mapPayloadPostToPublic, resolvePayloadPublishedAt } from '@/lib/cms/map-post';
import type { PayloadPost } from '@/lib/cms/types';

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

console.log('lib/cms/map-post.test.ts ok');
