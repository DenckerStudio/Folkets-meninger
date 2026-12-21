import assert from 'node:assert/strict';
import { createCmsSsoToken, verifyCmsSsoToken } from './cmsSsoToken';

const secret = 'cms-local-sso-secret';
const now = Date.UTC(2026, 1, 1, 0, 0, 0);
const token = createCmsSsoToken({
  email: 'user@folkets-meninger.no',
  secret,
  nowMs: now,
  nonce: 'n',
});

assert.ok(verifyCmsSsoToken({ token, secret, nowMs: now }).ok);

console.log('cms/src/lib/cmsSsoToken.test.ts ok');