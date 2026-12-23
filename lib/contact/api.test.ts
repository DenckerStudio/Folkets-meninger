import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NextResponse } from 'next/server';
import { CAP_VERIFICATION_REQUIRED_ERROR } from '@/lib/cap';
import { contactApiDeps, handleContactPost, type ContactApiDeps } from '@/lib/contact/api';

const validBody = {
  name: 'Ola Nordmann',
  email: 'ola@example.com',
  category: 'generelt',
  subject: 'Hei',
  message: 'Dette er en testmelding med nok tegn.',
  page_url: '/dashboard/saker',
  capToken: 'cap-token',
  company: '',
};

function makeDeps(overrides: Partial<ContactApiDeps> = {}): {
  deps: ContactApiDeps;
  insertRows: Array<Record<string, unknown>>;
  emails: Array<Record<string, unknown>>;
} {
  const insertRows: Array<Record<string, unknown>> = [];
  const emails: Array<Record<string, unknown>> = [];
  const deps: ContactApiDeps = {
    checkRateLimit: async () => ({ ok: true, remaining: 4 }),
    requireCapTokenInBody: async () => null,
    getServerSupabase: async () =>
      ({
        auth: {
          getUser: async () => ({ data: { user: null } }),
        },
      }) as Awaited<ReturnType<ContactApiDeps['getServerSupabase']>>,
    getServiceSupabase: () =>
      ({
        from: () => ({
          insert: async (row: Record<string, unknown>) => {
            insertRows.push(row);
            return { error: null };
          },
        }),
      }) as unknown as ReturnType<ContactApiDeps['getServiceSupabase']>,
    sendContactMessageEmail: async (input) => {
      emails.push(input);
      return true;
    },
    serviceRoleConfigured: () => true,
    ipHashSecret: () => 'test-secret',
    ...overrides,
  };
  return { deps, insertRows, emails };
}

async function post(body: Record<string, unknown>, deps: ContactApiDeps) {
  return handleContactPost(
    new Request('http://localhost/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
    deps,
  );
}

const routeSrc = readFileSync(join(process.cwd(), 'app/api/contact/route.ts'), 'utf8');
assert.match(routeSrc, /handleContactPost\(request\)/);

async function run() {
{
  const { deps, insertRows, emails } = makeDeps();
  const res = await post(validBody, deps);
  assert.equal(res.status, 200);
  assert.equal(insertRows.length, 1);
  assert.equal(emails.length, 1);
  assert.equal(insertRows[0]?.email, 'ola@example.com');
}

{
  const { deps } = makeDeps();
  const res = await post({ ...validBody, email: 'not-an-email' }, deps);
  assert.equal(res.status, 400);
}

{
  const { deps } = makeDeps({
    requireCapTokenInBody: async () =>
      NextResponse.json({ error: CAP_VERIFICATION_REQUIRED_ERROR }, { status: 403 }),
  });
  const res = await post({ ...validBody, capToken: '' }, deps);
  assert.equal(res.status, 403);
}

{
  let rateCalls = 0;
  const { deps } = makeDeps({
    checkRateLimit: async () => {
      rateCalls += 1;
      return rateCalls === 1
        ? { ok: false, retryAfterSeconds: 30 }
        : { ok: true, remaining: 4 };
    },
  });
  const res = await post(validBody, deps);
  assert.equal(res.status, 429);
}

{
  const { deps } = makeDeps({
    getServiceSupabase: () =>
      ({
        from: () => ({
          insert: async () => ({ error: { message: 'db down' } }),
        }),
      }) as unknown as ReturnType<ContactApiDeps['getServiceSupabase']>,
    sendContactMessageEmail: async () => false,
  });
  const res = await post(validBody, deps);
  assert.equal(res.status, 500);
}

{
  const { deps } = makeDeps({
    getServiceSupabase: () =>
      ({
        from: () => ({
          insert: async () => ({ error: { message: 'db down' } }),
        }),
      }) as unknown as ReturnType<ContactApiDeps['getServiceSupabase']>,
    sendContactMessageEmail: async () => true,
  });
  const res = await post(validBody, deps);
  assert.equal(res.status, 200);
}

  console.log('lib/contact/api.test.ts: ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});