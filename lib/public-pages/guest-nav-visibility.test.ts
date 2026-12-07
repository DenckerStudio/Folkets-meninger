import assert from 'node:assert/strict';
import {
  guestHiddenNavHrefsFromVisibility,
  isHrefHiddenForGuest,
} from '@/lib/public-pages/guest-nav-visibility';
import { routes } from '@/lib/routes';

const hidden = new Set(guestHiddenNavHrefsFromVisibility({ folketsMeninger: false, innsikt: false }));
assert.equal(hidden.has(routes.folketsMeninger), true);
assert.equal(hidden.has(routes.innsikt), true);

const visible = guestHiddenNavHrefsFromVisibility({ folketsMeninger: true, innsikt: true });
assert.deepEqual(visible, []);

assert.equal(isHrefHiddenForGuest(routes.folketsMeninger, hidden, false), true);
assert.equal(isHrefHiddenForGuest(routes.folketsMeninger, hidden, true), false);
assert.equal(isHrefHiddenForGuest(routes.utforsk, hidden, false), false);

console.log('lib/public-pages/guest-nav-visibility.test.ts: ok');