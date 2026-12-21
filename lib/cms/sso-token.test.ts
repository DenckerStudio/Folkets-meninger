import assert from 'node:assert/strict';
import {
  FM_CMS_SSO_MAX_TTL_SEC,
  createCmsSsoToken,
  verifyCmsSsoToken,
} from './sso-token';

const secret = 'test-sso-secret-for-unit-tests-only';

const baseNow = Date.UTC(2026, 5, 1, 12, 0, 0);

const token = createCmsSsoToken({
  email: 'Admin@Example.com',
  secret,
  nowMs: baseNow,
  nonce: 'nonce-one',
});

assert.ok(verifyCmsSsoToken({ token, secret, nowMs: baseNow }).ok);

const badSig = `${token.slice(0, -1)}x`;
assert.equal(verifyCmsSsoToken({ token: badSig, secret, nowMs: baseNow }).ok, false);

const parts = token.split('.');
const tamperedPayload = Buffer.from(
  JSON.stringify({
    email: 'other@example.com',
    exp: Math.floor(baseNow / 1000) + FM_CMS_SSO_MAX_TTL_SEC,
    nonce: 'nonce-one',
  }),
  'utf8',
).toString('base64url');
const tampered = `${tamperedPayload}.${parts[1]}`;
assert.equal(verifyCmsSsoToken({ token: tampered, secret, nowMs: baseNow }).ok, false);

const expired = createCmsSsoToken({
  email: 'admin@example.com',
  secret,
  nowMs: baseNow - FM_CMS_SSO_MAX_TTL_SEC * 1000 - 1_000,
  nonce: 'nonce-expired',
});
assert.equal(
  verifyCmsSsoToken({ token: expired, secret, nowMs: baseNow }).ok,
  false,
);

const tooFarFuture = createCmsSsoToken({
  email: 'admin@example.com',
  secret,
  nowMs: baseNow + 60_000,
  nonce: 'nonce-future',
});
assert.equal(
  verifyCmsSsoToken({ token: tooFarFuture, secret, nowMs: baseNow }).ok,
  false,
);

import { SsoNonceCache } from '../../cms/src/lib/ssoNonceCache';

const cache = new SsoNonceCache(() => baseNow);
const replayToken = createCmsSsoToken({
  email: 'admin@example.com',
  secret,
  nowMs: baseNow,
  nonce: 'nonce-replay',
});
const verifiedReplay = verifyCmsSsoToken({
  token: replayToken,
  secret,
  nowMs: baseNow,
});
assert.ok(verifiedReplay.ok);
const exp = verifiedReplay.payload.exp;
assert.equal(cache.consume('nonce-replay', exp), true);
assert.equal(cache.consume('nonce-replay', exp), false);

console.log('lib/cms/sso-token.test.ts ok');