import assert from 'node:assert/strict';
import {
  ADMIN_OPS_TOOL_DEFINITIONS,
  loadAdminOpsToolsConfig,
  loadAdminOpsToolsForPage,
  resolveAdminOpsToolTabId,
  visibleAdminOpsTools,
} from '@/lib/admin/ops-tools/admin-ops-tools-config';

const envKeys = ADMIN_OPS_TOOL_DEFINITIONS.map((row) => row.envVar);
const previous: Record<string, string | undefined> = {};
for (const key of envKeys) {
  previous[key] = process.env[key];
}

function restoreEnv() {
  for (const key of envKeys) {
    const value = previous[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

try {
  process.env.GLITCHTIP_ADMIN_URL = 'https://glitch.example.test';
  process.env.UPTIME_KUMA_ADMIN_URL = 'https://uptime.example.test';
  process.env.LISTMONK_ADMIN_URL = 'https://listmonk.example.test';
  process.env.UNLIGHTHOUSE_ADMIN_URL = 'https://lighthouse.example.test';
  delete process.env.BESZEL_ADMIN_URL;
  delete process.env.DOZZLE_ADMIN_URL;
  delete process.env.POSTIZ_ADMIN_URL;

  const allSet = loadAdminOpsToolsConfig();
  assert.equal(allSet.length, 10);
  assert.ok(
    allSet.every(
      (row) =>
        row.panelKind !== 'iframe' ||
        row.url?.startsWith('https://') ||
        row.url?.startsWith('http://') ||
        row.hideTabWhenUnconfigured,
    ),
  );

  const visibleOnlyCore = loadAdminOpsToolsForPage();
  assert.equal(visibleOnlyCore.length, 7);
  assert.ok(!visibleOnlyCore.some((row) => row.hideTabWhenUnconfigured));

  process.env.BESZEL_ADMIN_URL = 'https://beszel.example.test';
  const withBeszel = loadAdminOpsToolsForPage();
  assert.equal(withBeszel.length, 8);
  assert.ok(withBeszel.some((row) => row.id === 'serverovervaking'));

  process.env.GLITCHTIP_ADMIN_URL = 'javascript:evil()';
  process.env.UPTIME_KUMA_ADMIN_URL = '';
  delete process.env.LISTMONK_ADMIN_URL;
  process.env.UNLIGHTHOUSE_ADMIN_URL = 'data:text/html,x';
  process.env.DOZZLE_ADMIN_URL = 'not-valid';

  const partial = loadAdminOpsToolsConfig();
  assert.equal(partial.find((r) => r.id === 'feilsporing')?.url, null);
  assert.equal(partial.find((r) => r.id === 'oppetid')?.url, null);
  assert.equal(partial.find((r) => r.id === 'nyhetsbrev')?.url, null);
  assert.equal(partial.find((r) => r.id === 'seo-ytelse')?.url, null);
  assert.equal(partial.find((r) => r.id === 'docker-logger')?.url, null);

  const partialVisible = visibleAdminOpsTools(partial);
  assert.equal(partialVisible.length, 8);
  assert.ok(partialVisible.every((row) => !row.hideTabWhenUnconfigured || row.url));
  assert.ok(!partialVisible.some((row) => row.id === 'docker-logger'));

  process.env.LISTMONK_ADMIN_URL = 'http://127.0.0.1:9000';
  const withLocal = loadAdminOpsToolsForPage();
  assert.equal(withLocal.find((r) => r.id === 'nyhetsbrev')?.url, 'http://127.0.0.1:9000/');

  assert.equal(resolveAdminOpsToolTabId('nyhetsbrev', withLocal), 'nyhetsbrev');
  assert.equal(resolveAdminOpsToolTabId('bogus', withLocal), 'nyhetsbrev');
  assert.equal(resolveAdminOpsToolTabId('docker-logger', withLocal), 'nyhetsbrev');

  process.env.POSTIZ_ADMIN_URL = 'https://postiz.example.test';
  const withPostiz = loadAdminOpsToolsForPage();
  assert.equal(resolveAdminOpsToolTabId('sosiale-medier', withPostiz), 'sosiale-medier');

  const coreOnlyVisible = ADMIN_OPS_TOOL_DEFINITIONS.filter((row) => !row.hideTabWhenUnconfigured).map(
    (row) => ({
      ...row,
      url: null,
    }),
  );
  assert.equal(resolveAdminOpsToolTabId(null, coreOnlyVisible), 'feilsporing');
} finally {
  restoreEnv();
}

console.log('lib/admin/ops-tools/admin-ops-tools-config.test.ts: ok');