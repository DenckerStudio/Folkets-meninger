import assert from 'node:assert/strict';
import {
  legacyMinSidePathRedirect,
  minSideLegacyStemmePlusSettingsHref,
  resolveMinSideSettingsSection,
} from '@/lib/min-side/settings';
import { routes } from '@/lib/routes';

const prevFmPaused = process.env.FM_STEMME_PLUS_PAUSED;
const prevPublicPaused = process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED;

function setStemmePlusPaused(paused: boolean) {
  const value = paused ? '1' : '0';
  process.env.FM_STEMME_PLUS_PAUSED = value;
  process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED = value;
}

setStemmePlusPaused(true);

assert.equal(resolveMinSideSettingsSection('stemme-plus'), 'personvern');
assert.equal(resolveMinSideSettingsSection('nokler'), 'preferanser');
assert.match(minSideLegacyStemmePlusSettingsHref(), /del=personvern/);

const base = routes.minSide;
assert.match(
  legacyMinSidePathRedirect(`${base}/stemme-plus`) ?? '',
  /del=personvern/,
);
assert.match(legacyMinSidePathRedirect(`${base}/nokler`) ?? '', /del=personvern/);

setStemmePlusPaused(false);
assert.equal(resolveMinSideSettingsSection('stemme-plus'), 'stemme-plus');
assert.match(minSideLegacyStemmePlusSettingsHref(), /del=stemme-plus/);

if (prevFmPaused === undefined) {
  delete process.env.FM_STEMME_PLUS_PAUSED;
} else {
  process.env.FM_STEMME_PLUS_PAUSED = prevFmPaused;
}
if (prevPublicPaused === undefined) {
  delete process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED;
} else {
  process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED = prevPublicPaused;
}

console.log('lib/min-side/settings.test.ts: ok');