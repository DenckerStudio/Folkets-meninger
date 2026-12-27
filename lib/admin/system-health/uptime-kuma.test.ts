import assert from 'node:assert/strict';
import { responseBodyLooksLikeHtml } from '@/lib/admin/system-health/fetch-json';
import {
  buildUptimeKumaHeartbeatUrl,
  countMonitorsFromHeartbeatPayload,
  latestMonitorStatusFromHeartbeats,
  loadSystemHealthUptimeKuma,
  readUptimeKumaFetchBaseUrl,
} from '@/lib/admin/system-health/uptime-kuma';

const saved = {
  admin: process.env.UPTIME_KUMA_ADMIN_URL,
  internal: process.env.UPTIME_KUMA_INTERNAL_URL,
  slug: process.env.UPTIME_KUMA_STATUS_PAGE_SLUG,
};

function restoreEnv() {
  if (saved.admin === undefined) delete process.env.UPTIME_KUMA_ADMIN_URL;
  else process.env.UPTIME_KUMA_ADMIN_URL = saved.admin;
  if (saved.internal === undefined) delete process.env.UPTIME_KUMA_INTERNAL_URL;
  else process.env.UPTIME_KUMA_INTERNAL_URL = saved.internal;
  if (saved.slug === undefined) delete process.env.UPTIME_KUMA_STATUS_PAGE_SLUG;
  else process.env.UPTIME_KUMA_STATUS_PAGE_SLUG = saved.slug;
}

async function run() {
  assert.equal(latestMonitorStatusFromHeartbeats([{ status: 1 }, { status: 0 }]), 0);

  const counted = countMonitorsFromHeartbeatPayload({
    heartbeatList: {
      '10': [{ status: 1 }],
      '11': [{ status: 3 }, { status: 1 }],
      '12': [{ status: 0 }],
    },
  });
  assert.equal(counted.total, 3);
  assert.equal(counted.down, 1);

  assert.equal(
    buildUptimeKumaHeartbeatUrl('http://kuma.internal:3011/', 'folkets'),
    'http://kuma.internal:3011/api/status-page/heartbeat/folkets',
  );

  assert.equal(responseBodyLooksLikeHtml('text/html; charset=utf-8', '<html></html>'), true);
  assert.equal(responseBodyLooksLikeHtml('application/json', '<!DOCTYPE html><html>'), true);
  assert.equal(responseBodyLooksLikeHtml('application/json', '{"heartbeatList":{}}'), false);

  process.env.UPTIME_KUMA_ADMIN_URL = 'https://uptime.public.test/';
  process.env.UPTIME_KUMA_INTERNAL_URL = 'http://192.168.1.10:3011';
  assert.equal(readUptimeKumaFetchBaseUrl(), 'http://192.168.1.10:3011/');
  delete process.env.UPTIME_KUMA_INTERNAL_URL;
  assert.equal(readUptimeKumaFetchBaseUrl(), 'https://uptime.public.test/');

  process.env.UPTIME_KUMA_INTERNAL_URL = 'http://192.168.1.10:3011';
  process.env.UPTIME_KUMA_STATUS_PAGE_SLUG = 'folkets';
  let fetchedUrl = '';
  const okFetch: typeof fetch = async (input) => {
    fetchedUrl = String(input);
    return new Response(JSON.stringify({ heartbeatList: { '1': [{ status: 1 }] } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  await loadSystemHealthUptimeKuma(okFetch);
  assert.match(fetchedUrl, /^http:\/\/192\.168\.1\.10:3011\/api\/status-page\/heartbeat\/folkets$/);

  const htmlFetch: typeof fetch = async () =>
    new Response('<!DOCTYPE html><title>Cloudflare Access</title>', {
      status: 200,
      headers: { 'Content-Type': 'text/html' },
    });
  const htmlResult = await loadSystemHealthUptimeKuma(htmlFetch);
  assert.equal(htmlResult.status, 'unavailable');
  if (htmlResult.status === 'ready') {
    assert.equal(htmlResult.adminUrl, 'https://uptime.public.test/');
  }
}

run()
  .then(() => {
    restoreEnv();
    console.log('lib/admin/system-health/uptime-kuma.test.ts: ok');
  })
  .catch((err) => {
    restoreEnv();
    throw err;
  });