import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { requireAdmin } from '@/lib/admin/gate';
import {
  adminSiteFeedbackApiDeps,
  handleAdminSiteFeedbackGet,
  handleAdminSiteFeedbackPatch,
  type AdminSiteFeedbackApiDeps,
} from '@/lib/admin/site-feedback/api';
import { maskSiteFeedbackEmail } from '@/lib/admin/site-feedback/mask-email';
import type { SiteFeedbackAdminRow } from '@/lib/admin/site-feedback/types';

const sampleRow: SiteFeedbackAdminRow = {
  id: '00000000-0000-4000-8000-000000000099',
  created_at: '2026-12-14T13:05:00.000Z',
  name: 'Ola',
  email: 'ola@example.com',
  category: 'idé',
  message: 'Hei!',
  page_path: '/innspill',
  status: 'ny',
  handled_at: null,
  handled_by: null,
  suggested_category: null,
  suggested_duplicate_of: null,
  suggested_spam: null,
  suggested_privacy_flag: null,
  suggestion_model: null,
  suggested_at: null,
};

function makeDeps(overrides: Partial<AdminSiteFeedbackApiDeps> = {}): {
  deps: AdminSiteFeedbackApiDeps;
  calls: { updates: Array<{ id: string; status: string; adminId: string }> };
} {
  const calls = { updates: [] as Array<{ id: string; status: string; adminId: string }> };
  const deps: AdminSiteFeedbackApiDeps = {
    requireAdmin: async () => ({ ok: true, userId: 'admin-1' }),
    list: async () => ({ items: [sampleRow], page: 1, pageSize: 20, total: 1 }),
    getById: async (id) => (id === sampleRow.id ? sampleRow : null),
    updateStatus: async (id, status, adminUserId) => {
      calls.updates.push({ id, status, adminId: adminUserId });
      return {
        ...sampleRow,
        id,
        status,
        handled_at: status === 'ny' ? null : '2026-12-14T14:00:00.000Z',
        handled_by: status === 'ny' ? null : adminUserId,
      };
    },
    serviceRoleConfigured: () => true,
    ...overrides,
  };
  return { deps, calls };
}

async function testGate403() {
  const { deps, calls } = makeDeps({
    requireAdmin: async () => ({ ok: false, status: 403, error: 'Ingen tilgang' }),
  });
  const listed = await handleAdminSiteFeedbackGet(new Request('http://localhost/api/admin/innspill'), deps);
  assert.equal(listed.status, 403);
  assert.deepEqual(listed.body, { error: 'Ingen tilgang' });

  const patched = await handleAdminSiteFeedbackPatch(
    new Request('http://localhost/api/admin/innspill', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: sampleRow.id, status: 'lest' }),
    }),
    deps,
  );
  assert.equal(patched.status, 403);
  assert.equal(calls.updates.length, 0);

  const route = readFileSync(join(process.cwd(), 'apps/admin/app/api/admin/innspill/route.ts'), 'utf8');
  assert.match(route, /handleAdminSiteFeedbackGet\(request\)/);
  assert.match(route, /handleAdminSiteFeedbackPatch\(request\)/);
  assert.doesNotMatch(route, /adminSiteFeedbackApiDeps/);
  assert.equal(adminSiteFeedbackApiDeps.requireAdmin, requireAdmin);
}

async function testPatchValidation() {
  const { deps, calls } = makeDeps();

  for (const body of [{ status: 'lest' }, { id: 'not-a-uuid', status: 'lest' }, { id: sampleRow.id, status: 'ugyldig' }]) {
    const result = await handleAdminSiteFeedbackPatch(
      new Request('http://localhost/api/admin/innspill', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
      deps,
    );
    assert.equal(result.status, 400);
  }
  assert.equal(calls.updates.length, 0);

  const ok = await handleAdminSiteFeedbackPatch(
    new Request('http://localhost/api/admin/innspill', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: sampleRow.id, status: 'besvart' }),
    }),
    deps,
  );
  assert.equal(ok.status, 200);
  assert.equal(calls.updates.length, 1);
  assert.equal(calls.updates[0]?.status, 'besvart');
  assert.equal(calls.updates[0]?.adminId, 'admin-1');
  const item = ok.body.item as SiteFeedbackAdminRow;
  assert.equal(item.handled_by, 'admin-1');
  assert.ok(item.handled_at);
}

function testMaskEmail() {
  assert.equal(maskSiteFeedbackEmail('mathias@domene.no'), 'm•••@domene.no');
  assert.equal(maskSiteFeedbackEmail('  m@x.no '), 'm•••@x.no');
  assert.equal(maskSiteFeedbackEmail('invalid'), '•••');
}

async function testGetById() {
  const { deps } = makeDeps();
  const found = await handleAdminSiteFeedbackGet(
    new Request(`http://localhost/api/admin/innspill?id=${sampleRow.id}`),
    deps,
  );
  assert.equal(found.status, 200);
  assert.equal((found.body.item as SiteFeedbackAdminRow).id, sampleRow.id);

  const missing = await handleAdminSiteFeedbackGet(
    new Request('http://localhost/api/admin/innspill?id=00000000-0000-4000-8000-000000000000'),
    deps,
  );
  assert.equal(missing.status, 404);
}

async function testRun() {
  await testGate403();
  await testPatchValidation();
  await testGetById();
  testMaskEmail();
  console.log('lib/admin/site-feedback/api.test.ts: ok');
}

void testRun().catch((error) => {
  console.error(error);
  process.exit(1);
});