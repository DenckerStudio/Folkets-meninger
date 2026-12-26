import assert from 'node:assert/strict';
import { verifySomeMotorAgentAuth } from '@/lib/admin/publishing-studio/motor-auth';

const original = process.env.CRON_SECRET;
process.env.CRON_SECRET = 'motor-test-secret';

assert.equal(
  verifySomeMotorAgentAuth(
    new Request('http://localhost', { headers: { 'x-cron-secret': 'motor-test-secret' } }),
  ).ok,
  true,
);

assert.equal(
  verifySomeMotorAgentAuth(new Request('http://localhost')).ok,
  false,
);

if (original === undefined) delete process.env.CRON_SECRET;
else process.env.CRON_SECRET = original;

console.log('lib/admin/publishing-studio/some-motor/motor-auth.test.ts: ok');