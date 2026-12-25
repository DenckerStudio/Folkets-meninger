import assert from 'node:assert/strict';
import { verifyOrdVsHandlingIngestAuth } from '@/lib/admin/ord-vs-handling/ingest-auth';

const originalCron = process.env.CRON_SECRET;
const originalAgent = process.env.CMS_AGENT_API_KEY;

function restore() {
  if (originalCron === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = originalCron;
  if (originalAgent === undefined) delete process.env.CMS_AGENT_API_KEY;
  else process.env.CMS_AGENT_API_KEY = originalAgent;
}

process.env.CRON_SECRET = 'cron-test-secret';
delete process.env.CMS_AGENT_API_KEY;

assert.equal(
  verifyOrdVsHandlingIngestAuth(
    new Request('http://localhost', { headers: { 'x-cron-secret': 'cron-test-secret' } }),
  ).ok,
  true,
);

assert.equal(verifyOrdVsHandlingIngestAuth(new Request('http://localhost')).ok, false);

process.env.CMS_AGENT_API_KEY = 'agent-key-value';
assert.equal(
  verifyOrdVsHandlingIngestAuth(
    new Request('http://localhost', { headers: { 'x-cms-agent-key': 'agent-key-value' } }),
  ).ok,
  true,
);

restore();
console.log('lib/admin/ord-vs-handling/ingest-auth.test.ts ok');