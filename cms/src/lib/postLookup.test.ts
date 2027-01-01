import assert from 'node:assert/strict';
import type { Payload } from 'payload';
import { findPostBySlugOrSourceEvent, findPostsBySourceEventPrefix } from '@/lib/postLookup';

const calls: string[] = [];

const payload = {
  find: async (args: { where: Record<string, unknown>; sort?: string; draft?: boolean }) => {
    if ('id' in args.where) {
      assert.equal(args.draft, true);
      assert.deepEqual(args.where, { id: { in: [2, 1, 4, 5] }, _status: { equals: 'draft' } });
      calls.push('latest-drafts');
      return {
        docs: [
          { id: 2, slug: 'nyest', _status: 'draft', sourceEvent: 'research_topic:abc:var', expiredAt: null },
          { id: 1, slug: 'eldre', _status: 'draft', sourceEvent: 'research_topic:abc',
            expiredAt: '2026-11-10T12:00:00.000Z' },
          // No current row for id 4; stale main metadata must not say pending.
          { id: 5, slug: 'feil', _status: 'draft', sourceEvent: 'research_topic:different', expiredAt: null },
        ],
      };
    }
    if ('sourceEvent' in (args.where as { sourceEvent?: unknown })) {
      const where = args.where as { sourceEvent?: { like?: string; equals?: string } };
      if (where.sourceEvent?.like) {
        assert.equal(args.draft, false);
        calls.push(`prefix:${where.sourceEvent.like}`);
        return {
          docs: [
            {
              id: 2,
              slug: 'nyest',
              _status: 'draft',
              sourceEvent: 'research_topic:abc:var',
              updatedAt: '2026-11-03T13:00:00.000Z',
            },
            {
              id: 1,
              slug: 'eldre',
              _status: 'draft',
              sourceEvent: 'research_topic:abc',
              updatedAt: '2026-11-03T12:00:00.000Z',
              expiredAt: null, // stale main version; latest draft is expired
            },
            { id: 3, slug: 'publisert', _status: 'published', sourceEvent: 'research_topic:abc:published' },
            { id: 4, slug: 'usikker', _status: 'draft', sourceEvent: 'research_topic:abc:missing', expiredAt: null, review: { state: 'ny' } },
            { id: 5, slug: 'opprinnelig', _status: 'draft', sourceEvent: 'research_topic:abc:other', expiredAt: null, review: { state: 'ny' } },
          ],
        };
      }
      calls.push('sourceEvent');
      return { docs: [{ id: 1, slug: 'fra-event', _status: 'published' }] };
    }
    calls.push('slug');
    return { docs: [] };
  },
} as unknown as Payload;

void (async () => {
  const hit = await findPostBySlugOrSourceEvent(payload, {
    slug: 'min-slug',
    sourceEvent: 'evt-1',
  });
  assert.equal(hit?.slug, 'fra-event');
  assert.equal(hit?.cmsStatus, 'published');
  assert.deepEqual(calls, ['sourceEvent']);

  calls.length = 0;
  const miss = await findPostBySlugOrSourceEvent(payload, { slug: 'min-slug' });
  assert.equal(miss, null);
  assert.deepEqual(calls, ['slug']);

  calls.length = 0;
  const listed = await findPostsBySourceEventPrefix(payload, 'research_topic:abc');
  assert.equal(listed.length, 5);
  assert.equal(listed[0]?.slug, 'nyest');
  assert.equal(listed[0]?.expiredAt, null);
  assert.equal(listed[1]?.expiredAt, '2026-11-10T12:00:00.000Z');
  assert.equal(listed[2]?.cmsStatus, 'published');
  assert.equal(listed[3]?.cmsStatus, 'unknown');
  assert.equal(listed[3]?.reviewState, null);
  assert.equal(listed[3]?.expiredAt, undefined);
  assert.equal(listed[4]?.cmsStatus, 'unknown');
  assert.equal(listed[4]?.sourceEvent, 'research_topic:abc:other');
  assert.equal(listed[4]?.expiredAt, undefined);
  assert.match(calls[0] ?? '', /^prefix:/);
  assert.equal(calls[1], 'latest-drafts');

  console.log('cms/src/lib/postLookup.test.ts ok');
})();
