import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  adminContactMessageApiDeps,
  handleAdminContactMessageGet,
  handleAdminContactMessagePatch,
  type AdminContactMessageApiDeps,
} from '@/lib/admin/contact-messages/api';
import type { ContactMessageAdminRow } from '@/lib/admin/contact-messages/types';

const sampleRow: ContactMessageAdminRow = {
  id: '00000000-0000-4000-8000-000000000099',
  created_at: '2026-12-23T13:05:00.000Z',
  updated_at: '2026-12-23T13:05:00.000Z',
  name: 'Ola',
  email: 'ola@example.com',
  category: 'generelt',
  subject: 'Emne',
  message: 'Hei!',
  page_url: '/dashboard/saker',
  status: 'ny',
  admin_notes: null,
};

function makeDeps(overrides: Partial<AdminContactMessageApiDeps> = {}): AdminContactMessageApiDeps {
  return {
    requireAdmin: async () => ({ ok: true, userId: 'admin-1' }),
    list: async () => ({ items: [sampleRow], page: 1, pageSize: 20, total: 1 }),
    update: async (id, patch) => ({
      ...sampleRow,
      id,
      status: patch.status ?? sampleRow.status,
      admin_notes: patch.admin_notes !== undefined ? patch.admin_notes : sampleRow.admin_notes,
    }),
    serviceRoleConfigured: () => true,
    ...overrides,
  };
}

const route = readFileSync(
  join(process.cwd(), 'apps/admin/app/api/admin/kontaktmeldinger/route.ts'),
  'utf8',
);
assert.match(route, /handleAdminContactMessageGet\(request\)/);
assert.match(route, /handleAdminContactMessagePatch\(request\)/);

async function run() {
  const listed = await handleAdminContactMessageGet(
    new Request('http://localhost/api/admin/kontaktmeldinger'),
    makeDeps(),
  );
  assert.equal(listed.status, 200);
  assert.equal((listed.body as { total?: number }).total, 1);

  const patched = await handleAdminContactMessagePatch(
    new Request('http://localhost/api/admin/kontaktmeldinger', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: sampleRow.id, status: 'lest' }),
    }),
    makeDeps(),
  );
  assert.equal(patched.status, 200);

  console.log('lib/admin/contact-messages/api.test.ts: ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});