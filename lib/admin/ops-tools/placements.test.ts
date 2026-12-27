import assert from 'node:assert/strict';
import { mapVerktoyQueryToDestination } from '@/lib/admin/ops-tools/placements';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

assert.equal(
  mapVerktoyQueryToDestination('?tab=oppetid'),
  `${adminHubRoutes.driftOgHelse}?verktoy=oppetid`,
);
assert.equal(mapVerktoyQueryToDestination('?tab=nyhetsbrev').includes('publiseringsstudio'), true);

console.log('lib/admin/ops-tools/placements.test.ts: ok');