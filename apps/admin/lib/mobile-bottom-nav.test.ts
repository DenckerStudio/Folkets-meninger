import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ADMIN_MOBILE_BOTTOM_NAV_ITEMS,
  adminMobileBottomNavIsActive,
} from '../../../lib/admin/mobile-bottom-nav';
import { adminHubRoutes } from '../../../lib/admin/hub-routes';

const adminRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

assert.equal(ADMIN_MOBILE_BOTTOM_NAV_ITEMS.length, 5);
assert.deepEqual(
  ADMIN_MOBILE_BOTTOM_NAV_ITEMS.map((item) => item.label),
  ['Oversikt', 'Utkastkø', 'Publiser', 'Statistikk', 'Mer'],
);

assert.equal(
  adminMobileBottomNavIsActive('/dashboard/admin', adminHubRoutes.oversikt),
  true,
);
assert.equal(
  adminMobileBottomNavIsActive('/dashboard/admin/statistikk', adminHubRoutes.statistikk),
  true,
);
assert.equal(
  adminMobileBottomNavIsActive('/dashboard/admin/godkjenning', adminHubRoutes.godkjenning),
  true,
);
assert.equal(
  adminMobileBottomNavIsActive('/dashboard/admin/innhold/x', adminHubRoutes.oversikt),
  false,
);

const shell = readFileSync(join(adminRoot, 'components/admin-app-shell.tsx'), 'utf8');
assert.match(shell, /AdminMobileBottomNav/);
assert.match(shell, /max-md:pb-\[calc\(var\(--admin-mobile-bottom-nav-height\)/);
assert.match(shell, /env\(safe-area-inset-bottom\)/);
assert.match(shell, /hidden md:contents/, 'sidemeny skal skjules under md når bunnnav er synlig');

console.log('apps/admin/lib/mobile-bottom-nav.test.ts: ok');