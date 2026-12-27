import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const clientSrc = readFileSync(
  join(process.cwd(), 'apps/admin/app/dashboard/admin/statistikk/admin-statistikk-client.tsx'),
  'utf8',
);
const hookSrc = readFileSync(
  join(process.cwd(), 'components/admin/analytics/use-umami-active-visitors.ts'),
  'utf8');

assert.match(clientSrc, /useUmamiActiveVisitors/);
assert.match(clientSrc, /AdminStatistikkPeriodToolbar/);
const toolbarSrc = readFileSync(
  join(process.cwd(), 'components/admin/analytics/admin-statistikk-period-toolbar.tsx'),
  'utf8',
);
assert.match(toolbarSrc, /«Aktive nå» er sanntid/);
assert.doesNotMatch(
  clientSrc,
  /umamiData\?\.activeVisitors/,
  'aktive nå skal ikke hentes fra periodelastet Umami-state',
);
assert.match(hookSrc, /\/api\/admin\/analytics\/umami\/active/);
assert.doesNotMatch(hookSrc, /periodDays|days=/);

console.log('lib/admin/analytics/admin-statistikk-active.test.ts: ok');