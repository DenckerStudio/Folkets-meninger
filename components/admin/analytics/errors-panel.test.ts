import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const panel = readFileSync(
  join(process.cwd(), 'components/admin/analytics/errors-panel.tsx'),
  'utf-8',
);
const client = readFileSync(
  join(process.cwd(), 'apps/admin/app/dashboard/admin/statistikk/admin-statistikk-client.tsx'),
  'utf-8',
);

assert.match(panel, /appLoading/);
assert.match(panel, /appError/);
assert.match(panel, /appReady/);
assert.match(panel, /Laster app-feil/);
assert.match(panel, /Kunne ikke laste app-feil/);
assert.match(panel, /role="alert"/);
assert.match(panel, /Fra serveren/);
assert.doesNotMatch(panel, /ikke satt opp ennå/);
assert.match(panel, /showServerErrors/);
assert.match(panel, /ResponsiveRankedTable/);
assert.match(client, /ADMIN_STATISTIKK_TABS/);
assert.match(client, /AdminStatistikkYtelseSeoPanel/);
assert.match(client, /AdminStatistikkDriftSection/);
assert.match(client, /useUmamiActiveVisitors/);
assert.doesNotMatch(client, /UmamiEmbedPanel/);
assert.doesNotMatch(client, /process\.env/);

console.log('components/admin/analytics/errors-panel.test.ts: ok');