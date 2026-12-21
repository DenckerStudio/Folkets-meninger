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
assert.match(panel, /title="Statusklasser fra serveren"/);
assert.match(panel, /title="5xx per dag fra serveren"/);
assert.match(panel, /caption className="sr-only">Topp app-feil siste 30 dager/);
assert.match(panel, /Topp 404 fra serveren/);
assert.match(panel, /fiveXxByDay/);
assert.match(panel, /formatBucketDateNb/);
assert.match(panel, /Ingen rader fra serveren ennå/);
assert.doesNotMatch(panel, /Ingen serverrader ennå/);
assert.doesNotMatch(panel, /Fra edge \(Traefik\)/);
assert.doesNotMatch(panel, /Coolify Expert/);

assert.match(client, /appLoading=\{appLoading\}/);
assert.match(client, /appError=\{appError\}/);
assert.match(client, /appReady=\{appReady\}/);
assert.match(client, /aria-hidden="true"/);
assert.match(client, /\(åpnes i ny fane\)/);
assert.match(client, /id: 'umami', label: 'Umami'/);
assert.match(client, /UmamiEmbedPanel/);
assert.match(client, /umamiShareUrl/);
assert.match(client, /HybridTimeSeriesChart/);
assert.doesNotMatch(client, /process\.env/);

const embed = readFileSync(
  join(process.cwd(), 'components/admin/analytics/umami-embed-panel.tsx'),
  'utf-8',
);
assert.match(embed, /UMAMI_SHARE_URL/);
assert.match(embed, /Åpne i ny fane/);

console.log('components/admin/analytics/errors-panel.test.ts: ok');
