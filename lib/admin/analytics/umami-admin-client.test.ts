import assert from 'node:assert/strict';
import {
  buildUmamiKpiComparison,
  deriveAvgVisitSeconds,
  deriveBounceRatePercent,
  fetchUmamiAdminDashboard,
  getUmamiAuthToken,
  loginUmami,
  resetUmamiAdminClientForTests,
  setUmamiFailureLoggerForTests,
  UMAMI_ADMIN_FETCH_TIMEOUT_MS,
  type UmamiAdminClientConfig,
  type UmamiApiFailureLog,
  type UmamiFetchFn,
} from '@/lib/admin/analytics/umami-admin-client.shared';

const config: UmamiAdminClientConfig = {
  baseUrl: 'http://umami.internal:3000',
  username: 'reader',
  password: 'secret',
  websiteId: '11111111-1111-4111-8111-111111111111',
};

function fakeJwt(expSeconds: number): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ exp: expSeconds })).toString('base64url');
  return `${header}.${payload}.sig`;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function main(): Promise<void> {
  assert.equal(deriveBounceRatePercent(25, 100), 25);
  assert.equal(deriveAvgVisitSeconds(300, 10), 30);
  const comparison = buildUmamiKpiComparison(
    { visits: 20, visitors: 12, pageviews: 40, bounces: 5, totaltime: 200 },
    { visits: 10, visitors: 8, pageviews: 20, bounces: 4, totaltime: 100 },
  );
  assert.equal(comparison.visits.delta, 10);
  assert.equal(comparison.pageViews.current, 40);

  resetUmamiAdminClientForTests();

  let loginCalls = 0;
  const loginFetch: UmamiFetchFn = async (input, init) => {
    const url = String(input);
    if (url.endsWith('/api/auth/login') && init?.method === 'POST') {
      loginCalls += 1;
      return jsonResponse({ token: fakeJwt(Math.floor(Date.now() / 1000) + 7200) });
    }
    throw new Error(`unexpected ${url}`);
  };

  await loginUmami(config, loginFetch);
  assert.equal(loginCalls, 1);

  loginCalls = 0;
  resetUmamiAdminClientForTests();
  const tokenA = await getUmamiAuthToken(config, loginFetch, { now: 1_700_000_000_000 });
  const tokenB = await getUmamiAuthToken(config, loginFetch, { now: 1_700_000_100_000 });
  assert.equal(tokenA, tokenB);
  assert.equal(loginCalls, 1);

  resetUmamiAdminClientForTests();
  const parallelStartTimes: Array<{ path: string; at: number }> = [];
  let statsHits = 0;
  const dashboardFetch: UmamiFetchFn = async (input, init) => {
    const url = String(input);
    if (url.endsWith('/api/auth/login')) {
      loginCalls += 1;
      return jsonResponse({ token: fakeJwt(Math.floor(Date.now() / 1000) + 7200) });
    }
  if (url.includes('/stats?')) {
      parallelStartTimes.push({ path: 'stats', at: Date.now() });
      statsHits += 1;
      if (statsHits === 1) {
        return new Response(null, { status: 401 });
      }
      return jsonResponse({
        pageviews: 40,
        visitors: 12,
        visits: 15,
        bounces: 6,
        totaltime: 450,
        comparison: { pageviews: 20, visitors: 8, visits: 10, bounces: 5, totaltime: 200 },
      });
    }
    if (url.includes('/pageviews?')) {
      parallelStartTimes.push({ path: 'pageviews', at: Date.now() });
      return jsonResponse({
        pageviews: [{ x: '2026-01-01', y: 2 }],
        sessions: [{ x: '2026-01-01', y: 1 }],
      });
    }
    if (url.includes('/active')) {
      parallelStartTimes.push({ path: 'active', at: Date.now() });
      return jsonResponse({ visitors: 3 });
    }
    if (url.includes('/metrics?') && url.includes('type=path')) {
      parallelStartTimes.push({ path: 'path', at: Date.now() });
      return jsonResponse([{ x: '/blogg', y: 9 }]);
    }
    if (url.includes('/metrics?') && url.includes('type=referrer')) {
      return jsonResponse([{ x: 'google.com', y: 4 }]);
    }
    if (url.includes('/metrics?') && url.includes('type=entry')) {
      return jsonResponse([{ x: '/', y: 3 }]);
    }
    if (url.includes('/metrics?') && url.includes('type=exit')) {
      return jsonResponse([{ x: '/blogg', y: 2 }]);
    }
    if (url.includes('/metrics?') && url.includes('type=device')) {
      return jsonResponse([{ x: 'desktop', y: 5 }]);
    }
    if (url.includes('/metrics?') && url.includes('type=browser')) {
      return jsonResponse([{ x: 'chrome', y: 5 }]);
    }
    if (url.includes('/metrics?') && url.includes('type=country')) {
      return jsonResponse([{ x: 'NO', y: 4 }]);
    }
    if (url.includes('/metrics?') && url.includes('type=missing')) {
      return jsonResponse(
        { error: { code: 'bad-request', message: 'Bad', status: 400 } },
        400,
      );
    }
    throw new Error(`unexpected ${url} ${init?.method ?? 'GET'}`);
  };

  loginCalls = 0;
  const data = await fetchUmamiAdminDashboard(config, 7, dashboardFetch);
  assert.equal(data.pageViews, 40);
  assert.equal(data.uniqueVisitors, 12);
  assert.equal(data.visits, 15);
  assert.equal(data.activeVisitors, 3);
  assert.equal(data.bounceRatePercent, 40);
  assert.equal(data.avgVisitSeconds, 30);
  assert.equal(data.comparison.visits.delta, 5);
  assert.equal(data.pageviewSeries[0]?.value, 2);
  assert.equal(data.visitSeries[0]?.value, 1);
  assert.equal(data.topPages[0]?.path, '/blogg');
  assert.equal(data.topSources[0]?.source, 'google.com');
  assert.equal(data.entryPages[0]?.label, '/');
  assert.equal(data.devices[0]?.label, 'desktop');
  assert.equal(data.browsers[0]?.label, 'chrome');
  assert.equal(data.countries[0]?.label, 'NO');
  assert.equal(loginCalls, 2);
  assert.equal(statsHits, 2);
  assert.ok(parallelStartTimes.length >= 4);
  const span =
    Math.max(...parallelStartTimes.map((row) => row.at)) -
    Math.min(...parallelStartTimes.map((row) => row.at));
  assert.ok(span < 50, `expected parallel fetches, span was ${span}ms`);

  const logged: UmamiApiFailureLog[] = [];
  setUmamiFailureLoggerForTests((entry) => logged.push(entry));
  const failFetch: UmamiFetchFn = async (input) => {
    if (String(input).endsWith('/api/auth/login')) {
      return jsonResponse({ token: fakeJwt(Math.floor(Date.now() / 1000) + 7200) });
    }
    if (String(input).includes('/stats?')) {
      return jsonResponse(
        { error: { code: 'forbidden', message: 'Forbidden', status: 403 } },
        403,
      );
    }
    if (String(input).includes('/pageviews?')) {
      return jsonResponse({ pageviews: [], sessions: [] });
    }
    if (String(input).includes('/active')) {
      return jsonResponse({ visitors: 0 });
    }
    if (String(input).includes('/metrics?')) {
      return jsonResponse([]);
    }
    return new Response(null, { status: 404 });
  };
  resetUmamiAdminClientForTests();
  await assert.rejects(
    () => fetchUmamiAdminDashboard(config, 7, failFetch),
    (err: unknown) => err instanceof Error && err.message === 'umami_stats_unavailable',
  );
  assert.ok(logged.some((row) => row.endpoint.includes('/stats') && row.status === 403));
  assert.ok(
    !JSON.stringify(logged).includes('secret') &&
      !JSON.stringify(logged).includes('reader') &&
      !JSON.stringify(logged).includes('password'),
  );

  setUmamiFailureLoggerForTests(null);
  resetUmamiAdminClientForTests();
  const hangingFetch: UmamiFetchFn = async (_input, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
    });

  await assert.rejects(
    () => getUmamiAuthToken(config, hangingFetch, { forceRefresh: true }),
    (err: unknown) => err instanceof Error,
  );
  assert.ok(UMAMI_ADMIN_FETCH_TIMEOUT_MS > 0);
}

main()
  .then(() => console.log('lib/admin/analytics/umami-admin-client.test.ts: ok'))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });