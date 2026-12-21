import assert from 'node:assert/strict';
import { createCmsSsoToken } from '@/lib/cmsSsoToken';
import { SsoNonceCache } from '@/lib/ssoNonceCache';
import { handleCmsSsoExchange } from '@/lib/ssoExchange';

const secret = 'cms-exchange-test-secret';
const baseNow = Date.UTC(2026, 6, 1, 8, 0, 0);

async function run(): Promise<void> {
  const cache = new SsoNonceCache(() => baseNow);
  const token = createCmsSsoToken({
    email: 'admin@example.com',
    secret,
    nowMs: baseNow,
    nonce: 'exchange-nonce-1',
  });

  const adminUser = { id: 1, email: 'admin@example.com', role: 'admin' as const };

  const publicServerUrl = 'https://cms.folkets-meninger.no';

  const success = await handleCmsSsoExchange({
    token,
    secret,
    nowMs: baseNow,
    nonceCache: cache,
    publicServerUrl,
    findUserByEmail: async (email) => (email === 'admin@example.com' ? adminUser : null),
    issueAuthCookie: async () => 'payload-token=jwt; Path=/; HttpOnly; SameSite=Lax',
  });

  assert.ok(success.ok);
  if (success.ok) {
    assert.match(success.setCookie, /payload-token=/);
    assert.equal(success.location, `${publicServerUrl}/admin`);
  }

  const withNext = await handleCmsSsoExchange({
    token: createCmsSsoToken({
      email: 'admin@example.com',
      secret,
      nowMs: baseNow,
      nonce: 'exchange-nonce-next',
    }),
    secret,
    nowMs: baseNow,
    nonceCache: cache,
    publicServerUrl,
    next: '/admin/collections/posts/99',
    findUserByEmail: async () => adminUser,
    issueAuthCookie: async () => 'payload-token=next; Path=/',
  });
  assert.ok(withNext.ok);
  if (withNext.ok) {
    assert.equal(withNext.location, `${publicServerUrl}/admin/collections/posts/99`);
  }

  const notAdmin = await handleCmsSsoExchange({
    token: createCmsSsoToken({
      email: 'redaktor@example.com',
      secret,
      nowMs: baseNow,
      nonce: 'exchange-nonce-2',
    }),
    secret,
    nowMs: baseNow,
    nonceCache: cache,
    publicServerUrl,
    findUserByEmail: async () => ({ id: 2, email: 'redaktor@example.com', role: 'redaktor' }),
    issueAuthCookie: async () => 'payload-token=x',
  });
  assert.equal(notAdmin.ok, false);
  if (!notAdmin.ok) {
    assert.equal(notAdmin.status, 403);
  }

  const replayToken = createCmsSsoToken({
    email: 'admin@example.com',
    secret,
    nowMs: baseNow,
    nonce: 'exchange-nonce-replay',
  });
  const replayCache = new SsoNonceCache(() => baseNow);
  const first = await handleCmsSsoExchange({
    token: replayToken,
    secret,
    nowMs: baseNow,
    nonceCache: replayCache,
    publicServerUrl,
    findUserByEmail: async () => adminUser,
    issueAuthCookie: async () => 'payload-token=replay; Path=/',
  });
  assert.ok(first.ok);
  const second = await handleCmsSsoExchange({
    token: replayToken,
    secret,
    nowMs: baseNow,
    nonceCache: replayCache,
    publicServerUrl,
    findUserByEmail: async () => adminUser,
    issueAuthCookie: async () => 'payload-token=replay; Path=/',
  });
  assert.equal(second.ok, false);

  const noSecret = await handleCmsSsoExchange({
    token,
    secret: undefined,
    nowMs: baseNow,
    nonceCache: cache,
    publicServerUrl,
    findUserByEmail: async () => adminUser,
    issueAuthCookie: async () => 'payload-token=x',
  });
  assert.equal(noSecret.ok, false);
  if (!noSecret.ok) {
    assert.equal(noSecret.status, 503);
  }

}

run()
  .then(() => {
    console.log('cms/src/lib/ssoExchange.test.ts ok');
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });