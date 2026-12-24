import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  handleAdminGlossaryDelete,
  handleAdminGlossaryGet,
  handleAdminGlossaryPatch,
  handleAdminGlossaryPost,
} from '@/lib/admin/glossary/api';

const listRoute = readFileSync(
  join(process.cwd(), 'apps/admin/app/api/admin/glossary/route.ts'),
  'utf8',
);
const idRoute = readFileSync(
  join(process.cwd(), 'apps/admin/app/api/admin/glossary/[id]/route.ts'),
  'utf8',
);
assert.match(listRoute, /handleAdminGlossaryGet/);
assert.match(listRoute, /handleAdminGlossaryPost/);
assert.match(idRoute, /handleAdminGlossaryPatch/);
assert.match(idRoute, /handleAdminGlossaryDelete/);

let revalidated = 0;

const deps = {
  requireAdmin: async () => ({ ok: true as const, userId: 'admin-1' }),
  listGlossaryTermsForAdmin: async () => [
    {
      id: 'term-1',
      slug: 'kortvedtak',
      term: 'Kortvedtak',
      aliases: [],
      short_definition:
        'Et kort stortingsvedtak som ofte gjelder en enkel sak eller detalj, uten lang lovprosess.',
      category: 'stortinget' as const,
      is_active: true,
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    },
  ],
  createGlossaryTerm: async () => {
    revalidated += 1;
    return {
      id: 'term-2',
      slug: 'innstilling',
      term: 'Innstilling',
      aliases: [],
      short_definition:
        'Forslag fra stortingskomité om hvordan Stortinget bør stemme i en sak i plenum.',
      category: 'stortinget' as const,
      is_active: true,
      created_at: '2026-01-02T00:00:00.000Z',
      updated_at: '2026-01-02T00:00:00.000Z',
    };
  },
  updateGlossaryTerm: async (id: string) => {
    revalidated += 1;
    return {
      id,
      slug: 'innstilling',
      term: 'Innstilling',
      aliases: ['innstillingen'],
      short_definition:
        'Forslag fra stortingskomité om hvordan Stortinget bør stemme i en sak i plenum.',
      category: 'stortinget' as const,
      is_active: false,
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-03T00:00:00.000Z',
    };
  },
  deleteGlossaryTerm: async () => {
    revalidated += 1;
  },
  revalidate: () => {
    revalidated += 1;
  },
  serviceRoleConfigured: () => true,
};

async function main() {
  const denied = await handleAdminGlossaryGet(new Request('http://localhost'), {
    ...deps,
    requireAdmin: async () => ({ ok: false, status: 403, error: 'Ingen tilgang' }),
  });
  assert.equal(denied.status, 403);

  const list = await handleAdminGlossaryGet(new Request('http://localhost'), deps);
  assert.equal(list.status, 200);
  assert.equal((list.body.items as unknown[]).length, 1);

  revalidated = 0;
  const created = await handleAdminGlossaryPost(
    new Request('http://localhost', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        term: 'Innstilling',
        short_definition:
          'Forslag fra stortingskomité om hvordan Stortinget bør stemme i en sak i plenum.',
        category: 'stortinget',
      }),
    }),
    deps,
  );
  assert.equal(created.status, 201);
  assert.ok(revalidated >= 2);

  revalidated = 0;
  const patched = await handleAdminGlossaryPatch(
    new Request('http://localhost', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: false }),
    }),
    'term-1',
    deps,
  );
  assert.equal(patched.status, 200);
  assert.ok(revalidated >= 2);

  revalidated = 0;
  const deleted = await handleAdminGlossaryDelete('term-1', deps);
  assert.equal(deleted.status, 200);
  assert.ok(revalidated >= 2);

  console.log('lib/admin/glossary/api.test.ts: ok');
}

void main();