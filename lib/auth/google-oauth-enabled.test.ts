import assert from 'node:assert/strict';
import { isGoogleOAuthEnabled } from '@/lib/auth/google-oauth-enabled';

const prev = process.env.NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED;

process.env.NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED = 'true';
assert.equal(isGoogleOAuthEnabled(), true);

process.env.NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED = 'false';
assert.equal(isGoogleOAuthEnabled(), false);

if (prev === undefined) {
  delete process.env.NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED;
} else {
  process.env.NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED = prev;
}

console.log('lib/auth/google-oauth-enabled.test.ts: ok');