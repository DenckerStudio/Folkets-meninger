import assert from 'node:assert/strict';
import { mapVerktoyQueryToDestination } from '@/lib/admin/ops-tools/placements';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

assert.equal(
  mapVerktoyQueryToDestination('?tab=kortlenker'),
  `${adminHubRoutes.innhold.publiseringsstudio}?verktoy=kortlenker`,
);
assert.equal(
  mapVerktoyQueryToDestination('?tab=undersokelser'),
  `${adminHubRoutes.innsikt}?verktoy=undersokelser`,
);
assert.equal(
  mapVerktoyQueryToDestination('?tab=ai-minne'),
  `${adminHubRoutes.data.research}?verktoy=ai-minne`,
);
assert.match(mapVerktoyQueryToDestination('?tab=oppetid'), /fane=verktoy/);
assert.match(mapVerktoyQueryToDestination('?tab=oppetid'), /verktoy=oppetid/);
assert.equal(mapVerktoyQueryToDestination(''), `${adminHubRoutes.statistikk}?fane=verktoy`);
assert.equal(
  mapVerktoyQueryToDestination('?tab=nyhetsbrev'),
  `${adminHubRoutes.innhold.publiseringsstudio}?verktoy=nyhetsbrev`,
);

console.log('lib/admin/ops-tools/placements.test.ts: ok');