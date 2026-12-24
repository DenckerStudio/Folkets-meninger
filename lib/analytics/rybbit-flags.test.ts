import assert from 'node:assert/strict';
import { isRybbitProxyConfigured, isRybbitSiteIdConfigured } from '@/lib/analytics/rybbit-flags';

delete process.env.NEXT_PUBLIC_RYBBIT_SITE_ID;
delete process.env.RYBBIT_LAN_URL;
assert.equal(isRybbitSiteIdConfigured(), false);
assert.equal(isRybbitProxyConfigured(), false);

process.env.NEXT_PUBLIC_RYBBIT_SITE_ID = 'ef912f637d4d';
assert.equal(isRybbitSiteIdConfigured(), true);
assert.equal(isRybbitProxyConfigured(), false);

process.env.RYBBIT_LAN_URL = 'http://rybbit.lan:3085';
assert.equal(isRybbitProxyConfigured(), true);

console.log('lib/analytics/rybbit-flags.test.ts: ok');