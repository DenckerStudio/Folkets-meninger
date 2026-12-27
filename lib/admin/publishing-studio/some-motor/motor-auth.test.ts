import assert from 'node:assert/strict';
import {
  authorizeSomeMotorGenerateRequest,
  verifySomeMotorAgentAuth,
} from '@/lib/admin/publishing-studio/motor-auth';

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

async function run(): Promise<void> {
  const denied = await authorizeSomeMotorGenerateRequest(
    new Request('http://localhost'),
    async () => ({
      ok: false,
      status: 403 as const,
      error: 'Ingen tilgang',
    }),
  );
  assert.equal(denied.ok, false);
  if (!denied.ok) assert.equal(denied.status, 403);

  const agentOk = await authorizeSomeMotorGenerateRequest(
    new Request('http://localhost', { headers: { 'x-cron-secret': 'motor-test-secret' } }),
    async () => ({ ok: false, status: 403 as const, error: 'Skal ikke kalles' }),
  );
  assert.equal(agentOk.ok, true);
  if (agentOk.ok) assert.equal(agentOk.mode, 'agent');

  if (original === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = original;

  console.log('lib/admin/publishing-studio/some-motor/motor-auth.test.ts: ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});