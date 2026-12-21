import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { resetUmamiAdminClientForTests } from '@/lib/admin/analytics/umami-admin-client.shared';
import { fetchUmamiWeeklyVisitorsUncached } from '@/lib/innsikt/umami-weekly-visitors.shared';

async function run() {
  resetUmamiAdminClientForTests();

  delete process.env.UMAMI_INTERNAL_URL;
  delete process.env.UMAMI_READONLY_USERNAME;
  delete process.env.UMAMI_READONLY_PASSWORD;
  delete process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID;

  const missing = await fetchUmamiWeeklyVisitorsUncached(async () => {
    throw new Error('should not fetch');
  });
  assert.equal(missing.status, 'unavailable');

  process.env.UMAMI_INTERNAL_URL = 'http://umami.internal:3000';
  process.env.UMAMI_READONLY_USERNAME = 'reader';
  process.env.UMAMI_READONLY_PASSWORD = 'secret';
  process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID = 'site-1';

  const ok = await fetchUmamiWeeklyVisitorsUncached(async (input) => {
    const url = String(input);
    if (url.endsWith('/api/auth/login')) {
      return new Response(JSON.stringify({ token: 'tok' }), { status: 200 });
    }
    if (url.includes('/pageviews?')) {
      return new Response(
        JSON.stringify({ sessions: [{ x: '2026-W01', y: 42 }, { x: '2026-W02', y: 7 }] }),
        { status: 200 },
      );
    }
    return new Response('{}', { status: 404 });
  });
  assert.equal(ok.status, 'ready');
  if (ok.status === 'ready') {
    assert.equal(ok.weeks.length, 2);
    assert.equal(ok.weeks[0]?.value, 42);
  }

  const fail = await fetchUmamiWeeklyVisitorsUncached(async (input) => {
    const url = String(input);
    if (url.endsWith('/api/auth/login')) {
      return new Response(JSON.stringify({ token: 'tok' }), { status: 200 });
    }
    return new Response('fail', { status: 500 });
  });
  assert.equal(fail.status, 'unavailable');

  const pageSrc = readFileSync(
    join(process.cwd(), 'app/dashboard/innsikt/page.tsx'),
    'utf-8',
  );
  assert.match(pageSrc, /INNSIKT_NON_REPRESENTATIVE_DISCLAIMER/);
  assert.match(pageSrc, /InnsiktKeyMetrics/);
  assert.match(pageSrc, /showSupportPoolCard/);

  console.log('lib/innsikt/umami-weekly-visitors.test.ts: ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});