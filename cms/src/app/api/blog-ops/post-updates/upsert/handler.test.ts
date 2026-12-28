import assert from 'node:assert/strict';
import { blogOpsPostUpdatesUpsertHandler } from './handler';

type Doc = { id: number | string; visibility?: string; _status?: string };

function mockPayload(args: {
  postId?: number;
  existing?: Doc | null;
  createThrows?: unknown;
  raceDoc?: Doc | null;
}) {
  const store: Doc[] = args.existing ? [args.existing] : [];
  return {
    find: async (query: { collection: string; where?: { eventKey?: { equals?: string } } }) => {
      if (query.collection === 'posts') {
        return { docs: args.postId ? [{ id: args.postId, slug: 'test-slug' }] : [] };
      }
      if (query.collection === 'post-updates') {
        const key = query.where?.eventKey?.equals;
        const doc = store.find((row) => `${args.postId}::evt-1` === key) ?? args.raceDoc;
        return { docs: doc ? [doc] : [] };
      }
      return { docs: [] };
    },
    create: async () => {
      if (args.createThrows) throw args.createThrows;
      const created = { id: 99, _status: 'draft', visibility: 'visible' };
      store.push(created);
      return created;
    },
  };
}

void (async () => {
  const missingPost = await blogOpsPostUpdatesUpsertHandler(
    { slug: 'test-innlegg', eventId: 'evt-1', updateDate: '2026-12-20', bodyMarkdown: 'tekst' },
    mockPayload({}) as never,
  );
  assert.equal(missingPost.ok, false);
  if (!missingPost.ok) assert.equal(missingPost.status, 404);

  const created = await blogOpsPostUpdatesUpsertHandler(
    {
      slug: 'test-innlegg',
      eventId: 'evt-1',
      updateDate: '2026-12-20',
      bodyMarkdown: 'tekst med nok ord for test.',
      publish: false,
    },
    mockPayload({ postId: 5 }) as never,
  );
  assert.equal(created.ok, true);
  if (created.ok) assert.equal(created.body.created, true);

  const raced = await blogOpsPostUpdatesUpsertHandler(
    {
      slug: 'test-innlegg',
      eventId: 'evt-1',
      updateDate: '2026-12-20',
      bodyMarkdown: 'tekst med nok ord for test.',
    },
    mockPayload({
      postId: 5,
      createThrows: { cause: { code: '23505' } },
      raceDoc: { id: 7, _status: 'published', visibility: 'visible' },
    }) as never,
  );
  assert.equal(raced.ok, true);
  if (raced.ok) assert.equal(raced.body.created, false);

  console.log('blog-ops post-updates upsert handler.test.ts: ok');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});