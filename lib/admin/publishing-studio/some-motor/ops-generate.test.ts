import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  handleSomeMotorOpsGeneratePost,
  type SomeMotorOpsGenerateDeps,
} from '@/lib/admin/publishing-studio/some-motor/ops-generate-core';
import {
  releaseSomeMotorRunLock,
  tryAcquireSomeMotorRunLock,
} from '@/lib/admin/publishing-studio/some-motor/run-lock';
import type { SomeMotorAutoSourceKind, SomeMotorRunResult } from '@/lib/admin/publishing-studio/some-motor/types';

const routeSrc = readFileSync(
  join(process.cwd(), 'app/api/ops/publishing-studio/some-motor/generate/route.ts'),
  'utf8',
);
assert.doesNotMatch(routeSrc, /postiz/i);
assert.doesNotMatch(routeSrc, /createPostizDraftFromStudio/);
assert.match(routeSrc, /verifyOpsSecret/);
assert.match(routeSrc, /handleSomeMotorOpsGeneratePost/);
assert.match(routeSrc, /non_blog/);
assert.match(routeSrc, /export async function GET/);
assert.match(routeSrc, /dryRun/);

const originalServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role';

releaseSomeMotorRunLock();

let runCalls = 0;
let lastOptions: { sourceKinds?: SomeMotorAutoSourceKind[]; excludeBlogSlugs?: ReadonlySet<string> } =
  {};
const mockDeps: SomeMotorOpsGenerateDeps = {
  runSomeMotor: async (_now, _actor, options = {}): Promise<SomeMotorRunResult> => {
    runCalls += 1;
    lastOptions = options;
    return {
      ok: true,
      created: [{ id: 'draft-1', fingerprint: 'blog:slug:x', channel: 'x' }],
      skipped: [],
      channels: ['x', 'bluesky'],
    };
  },
};

async function run() {
  const sync = await handleSomeMotorOpsGeneratePost(
    new Request('http://localhost', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sync: true, scope: 'blog' }),
    }),
    {},
    mockDeps,
  );
  assert.equal(sync.status, 200);
  assert.equal(sync.body.status, 'completed');
  assert.equal(sync.body.scope, 'blog');
  assert.equal(sync.body.createdCount, 1);
  assert.equal(runCalls, 1);
  assert.deepEqual(lastOptions.sourceKinds, ['blog']);

  const nonBlog = await handleSomeMotorOpsGeneratePost(
    new Request('http://localhost', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sync: true, scope: 'non_blog' }),
    }),
    {},
    mockDeps,
  );
  assert.equal(nonBlog.status, 200);
  assert.equal(nonBlog.body.scope, 'non_blog');
  assert.deepEqual(lastOptions.sourceKinds, [
    'stortinget_activity',
    'traffic',
    'search',
    'ord_vs_handling',
    'debatten',
  ]);

  const dryRunOnly = await handleSomeMotorOpsGeneratePost(
    new Request('http://localhost', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ scope: 'non_blog', dryRun: true }),
    }),
    {},
    mockDeps,
  );
  assert.equal(dryRunOnly.status, 400);

  const bad = await handleSomeMotorOpsGeneratePost(
    new Request('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ scope: 'nope' }),
    }),
    {},
    mockDeps,
  );
  assert.equal(bad.status, 400);

  await handleSomeMotorOpsGeneratePost(
    new Request('http://localhost', {
      method: 'POST',
      body: JSON.stringify({
        sync: true,
        scope: 'blog',
        excludeBlogSlugs: ['faktisk-slug'],
      }),
    }),
    {},
    mockDeps,
  );
  assert.equal(lastOptions.excludeBlogSlugs?.has('faktisk-slug'), true);

  let afterRan = false;
  const asyncRes = await handleSomeMotorOpsGeneratePost(
    new Request('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ scope: 'non_blog' }),
    }),
    {
      after: (fn) => {
        afterRan = true;
        void fn();
      },
    },
    mockDeps,
  );
  assert.equal(asyncRes.status, 202);
  assert.equal(asyncRes.body.status, 'started');
  assert.equal(asyncRes.body.scope, 'non_blog');
  assert.equal(afterRan, true);

  await new Promise((r) => setTimeout(r, 25));

  tryAcquireSomeMotorRunLock();
  const busy = await handleSomeMotorOpsGeneratePost(
    new Request('http://localhost', { method: 'POST', body: '{}' }),
    {},
    mockDeps,
  );
  assert.equal(busy.body.status, 'already_running');
  releaseSomeMotorRunLock();

  if (originalServiceKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY = originalServiceKey;

  console.log('lib/admin/publishing-studio/some-motor/ops-generate.test.ts: ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});