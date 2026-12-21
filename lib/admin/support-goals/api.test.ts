import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  handleSupportGoalDelete,
  handleSupportGoalPatch,
  handleSupportGoalsGet,
  handleSupportGoalsPost,
} from '@/lib/admin/support-goals/api';

const listRoute = readFileSync(
  join(process.cwd(), 'apps/admin/app/api/admin/support-goals/route.ts'),
  'utf8',
);
const idRoute = readFileSync(
  join(process.cwd(), 'apps/admin/app/api/admin/support-goals/[id]/route.ts'),
  'utf8',
);
assert.match(listRoute, /handleSupportGoalsGet/);
assert.match(listRoute, /handleSupportGoalsPost/);
assert.match(idRoute, /handleSupportGoalPatch/);
assert.match(idRoute, /handleSupportGoalDelete/);

let deactivateCalls = 0;

const deps = {
  requireAdmin: async () => ({ ok: true as const, userId: 'admin-1' }),
  listSupportGoals: async () => [
    {
      id: 'goal-1',
      title: 'Test',
      description: null,
      target_amount_nok: 1000,
      period_start: '2026-01-01T00:00:00.000Z',
      period_end: null,
      is_active: true,
      created_by: 'admin-1',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    },
  ],
  createSupportGoal: async () => {
    deactivateCalls += 1;
    return {
      id: 'goal-2',
      title: 'Nytt',
      description: null,
      target_amount_nok: 2000,
      period_start: '2026-01-01T00:00:00.000Z',
      period_end: null,
      is_active: true,
      created_by: 'admin-1',
      created_at: '2026-01-02T00:00:00.000Z',
      updated_at: '2026-01-02T00:00:00.000Z',
    };
  },
  updateSupportGoal: async (id: string) => {
    deactivateCalls += 1;
    return {
      id,
      title: 'Oppdatert',
      description: null,
      target_amount_nok: 2000,
      period_start: '2026-01-01T00:00:00.000Z',
      period_end: null,
      is_active: true,
      created_by: 'admin-1',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-03T00:00:00.000Z',
    };
  },
  deleteSupportGoal: async () => undefined,
  serviceRoleConfigured: () => true,
};

async function main() {
  const denied = await handleSupportGoalsGet(new Request('http://localhost'), {
    ...deps,
    requireAdmin: async () => ({ ok: false, status: 403, error: 'Ingen tilgang' }),
  });
  assert.equal(denied.status, 403);

  const listed = await handleSupportGoalsGet(new Request('http://localhost'), deps);
  assert.equal(listed.status, 200);

  const created = await handleSupportGoalsPost(
    new Request('http://localhost', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Nytt mål',
        target_amount_nok: 2000,
        is_active: true,
      }),
    }),
    deps,
  );
  assert.equal(created.status, 201);
  assert.equal(deactivateCalls, 1);

  const patched = await handleSupportGoalPatch(
    new Request('http://localhost', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ is_active: true }),
    }),
    'goal-1',
    deps,
  );
  assert.equal(patched.status, 200);
  assert.equal(deactivateCalls, 2);

  const removed = await handleSupportGoalDelete('goal-1', deps);
  assert.equal(removed.status, 200);

  console.log('lib/admin/support-goals/api.test.ts: ok');
}

void main();