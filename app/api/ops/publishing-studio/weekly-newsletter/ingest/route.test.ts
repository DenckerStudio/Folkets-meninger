import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { verifyOpsSecret } from '@/lib/ops-auth';

const originalSecret = process.env.CRON_SECRET;

function withSecret(secret: string | undefined, fn: () => void) {
  if (secret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = secret;
  try {
    fn();
  } finally {
    if (originalSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalSecret;
  }
}

const routeSrc = readFileSync(join(import.meta.dirname, 'route.ts'), 'utf8');
assert.match(routeSrc, /verifyOpsSecret/);
assert.match(routeSrc, /handleWeeklyNewsletterOpsIngestPost/);
assert.doesNotMatch(routeSrc, /createListmonk|listmonkCampaignRef/i);

withSecret('weekly-ingest-cron-secret', () => {
  const unauthorized = verifyOpsSecret(new Request('http://localhost', { method: 'POST' }));
  assert.equal(unauthorized.ok, false);

  const ok = verifyOpsSecret(
    new Request('http://localhost', {
      method: 'POST',
      headers: { 'x-cron-secret': 'weekly-ingest-cron-secret' },
    }),
  );
  assert.equal(ok.ok, true);
});

console.log('app/api/ops/publishing-studio/weekly-newsletter/ingest/route.test.ts: ok');