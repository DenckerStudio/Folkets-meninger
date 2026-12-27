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
import type { SomeMotorRunResult } from '@/lib/admin/publishing-studio/some-motor/types';

const routeSrc = readFileSync(
  join(process.cwd(), 'app/api/ops/publishing-studio/some-motor/generate/route.ts'),
  'utf8',
);
assert.doesNotMatch(routeSrc, /postiz/i);
assert.doesNotMatch(routeSrc, /createPostizDraftFromStudio/);
assert.match(routeSrc, /verifyOpsSecret/);
assert.match(routeSrc, /handleSomeMotorOpsGeneratePost/);

const originalServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role';

releaseSomeMotorRunLock();

let runCalls = 0;
const mockDeps: SomeMotorOpsGenerateDeps = {
  runSomeMotor: async (): Promise<SomeMotorRunResult> => {
    runCalls += 1;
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

  let afterRan = false;
  const asyncRes = await handleSomeMotorOpsGeneratePost(
    new Request('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ scope: 'all' }),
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
  assert.equal(afterRan, true);

  await new Promise((r) => setTimeout(r, 25));
  assert.equal(runCalls, 2);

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