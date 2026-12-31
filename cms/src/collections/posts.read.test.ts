import assert from 'node:assert/strict';
import { getPayload } from 'payload';
import config from '@payload-config';
import { GET } from '@/app/(payload)/api/[...slug]/route';

// Use the real REST and field serialization path with synthetic identities and rows.
// No connection, migrations, seeds or scheduled jobs.
(await config).jobs.autoRun = [];
const payload = await getPayload({ config, disableDBConnect: true, disableOnInit: true });
let row: Record<string, unknown>;
Object.assign(payload.db, {
  find: async () => ({ docs: [structuredClone(row)], totalDocs: 1 }),
  findOne: async () => structuredClone(row),
});
for (const role of [null, 'reader', 'agent', 'redaktor', 'admin'] as const) {
  const user = role ? { id: 7, role, collection: 'users' as const, email: 'test@example.test', createdAt: '', updatedAt: '' } : null;
  payload.authStrategies = [{ name: 'fixture', authenticate: async () => ({ user }) }];
  for (const origin of ['manual', 'n8n']) {
    const _status = role === 'agent' ? 'draft' : 'published';
    const allowed = role === 'admin' || role === 'redaktor' || (role === 'agent' && origin === 'n8n');
    row = {
      id: 1, title: 'Test', _status, origin,
      review: { state: 'ny', note: 'test', factReceipt: {}, interestScore: 1,
        interestRationale: 'test', interestScoredAt: new Date().toISOString(), interestAiUsed: true },
      suggestedTags: [{ id: 'test', value: 'test' }], social: { blueskyText: 'test' },
      sourceEvent: 'test', expiredAt: null, restoredAt: null,
      ai: { assisted: true, modelFamily: 'test', promptVersion: 'test', generatedAt: null },
    };
    for (const slug of [['posts'], ['posts', '1']]) {
      const res = await GET(new Request('http://localhost:3001/api/' + slug.join('/') + '?depth=0'),
        { params: Promise.resolve({ slug }) });
      assert.equal(res.status, 200);
      const json = await res.json();
      const post = json.docs ? json.docs[0] : json;
      assert.equal(post.title, 'Test');
      assert.equal(post.ai.assisted, true);
      assert.deepEqual(post.suggestedTags, allowed ? row.suggestedTags : []);
      for (const key of ['review', 'social', 'origin', 'sourceEvent', 'expiredAt', 'restoredAt']) {
        assert.equal(key in post, allowed, [role, origin, slug, key].join(' '));
      }
      for (const key of ['modelFamily', 'generatedAt', 'promptVersion']) {
        assert.equal(key in post.ai, allowed, key);
      }
    }
  }

  if (role === 'reader' || role === 'redaktor' || role === 'admin') {
    row = {
      id: 2, _status: 'published', visibility: 'visible', bodyMarkdown: 'Test',
      eventId: 'test', eventKey: 'test', sourceCorpus: {}, matchEvidence: {}, factReceipt: {},
    };
    const res = await GET(new Request('http://localhost:3001/api/post-updates?depth=0'),
      { params: Promise.resolve({ slug: ['post-updates'] }) });
    assert.equal(res.status, 200);
    const update = (await res.json()).docs[0];
    assert.equal(update.bodyMarkdown, 'Test');
    for (const key of ['eventId', 'eventKey', 'sourceCorpus', 'matchEvidence', 'factReceipt']) {
      assert.equal(key in update, role !== 'reader', key);
    }
  }
}
await payload.destroy();
console.log('posts REST read ok');
