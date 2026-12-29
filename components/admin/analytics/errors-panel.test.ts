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
const statPage = readFileSync(
  join(process.cwd(), 'apps/admin/app/dashboard/admin/statistikk/page.tsx'),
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
assert.match(panel, /title="Statusklasser fra serveren"/);
assert.match(panel, /title="5xx per dag fra serveren"/);
assert.match(panel, /periodDays/);
assert.match(panel, /appErrorsPeriodLabel/);
assert.match(panel, /Topp app-feil \(\{appErrorsPeriodLabel\}\)/);
assert.doesNotMatch(panel, /Topp app-feil siste 30 dager/);
assert.match(panel, /Topp 404 fra serveren/);
assert.match(panel, /fiveXxByDay/);
assert.match(panel, /formatBucketDateNb/);
assert.match(panel, /Ingen rader fra serveren ennå/);
assert.doesNotMatch(panel, /Ingen serverrader ennå/);
assert.doesNotMatch(panel, /Fra edge \(Traefik\)/);

assert.match(client, /ADMIN_STATISTIKK_TABS/);
assert.match(client, /AdminStatistikkYtelseSeoPanel/);
assert.match(statPage, /AdminPhase3HubLinks/);
assert.match(statPage, /faneRaw\?\.trim\(\) === 'feil'/);
assert.match(statPage, /#admin-drift-glitchtip/);
assert.doesNotMatch(client, /AdminStatistikkDriftSection/);
assert.match(client, /useUmamiActiveVisitors/);
assert.match(client, /AbortController/);
assert.doesNotMatch(client, /UmamiEmbedPanel/);
assert.doesNotMatch(client, /process\.env/);

console.log('components/admin/analytics/errors-panel.test.ts: ok');