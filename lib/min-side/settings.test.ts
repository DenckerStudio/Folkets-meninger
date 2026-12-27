import assert from 'node:assert/strict';
import {
  legacyMinSidePathRedirect,
  minSideLegacyStemmePlusSettingsHref,
  resolveMinSideSettingsSection,
} from '@/lib/min-side/settings';
import { routes } from '@/lib/routes';

const prevPaused = process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED;
process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED = '1';

assert.equal(resolveMinSideSettingsSection('stemme-plus'), 'personvern');
assert.equal(resolveMinSideSettingsSection('nokler'), 'preferanser');
assert.match(minSideLegacyStemmePlusSettingsHref(), /del=personvern/);

const base = routes.minSide;
assert.match(
  legacyMinSidePathRedirect(`${base}/stemme-plus`) ?? '',
  /del=personvern/,
);
assert.match(legacyMinSidePathRedirect(`${base}/nokler`) ?? '', /del=personvern/);

process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED = '0';
assert.equal(resolveMinSideSettingsSection('stemme-plus'), 'stemme-plus');
assert.match(minSideLegacyStemmePlusSettingsHref(), /del=stemme-plus/);

if (prevPaused === undefined) {
  delete process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED;
} else {
  process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED = prevPaused;
}

console.log('lib/min-side/settings.test.ts: ok');