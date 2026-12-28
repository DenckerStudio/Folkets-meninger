import assert from 'node:assert/strict';
import test from 'node:test';
import {
  legacyTabRedirectPath,
  minSideSectionHref,
  resolveMinSideSectionId,
} from '@/lib/min-side/sections';
import { minSideSettingsHref } from '@/lib/min-side/settings';
import {
  resolveLegacyProfileSettingsSection,
  resolveProfileTab,
} from '@/components/profile/profile-tabs';
import { routes } from '@/lib/routes';

const base = routes.minSide;
const prevFmPaused = process.env.FM_STEMME_PLUS_PAUSED;
const prevPublicPaused = process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED;

function setStemmePlusPaused(paused: boolean) {
  const value = paused ? '1' : '0';
  process.env.FM_STEMME_PLUS_PAUSED = value;
  process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED = value;
}

test('legacy tab query maps to canonical min-side paths', () => {
  assert.equal(legacyTabRedirectPath('historikk'), `${base}/mine-holdninger`);
  assert.equal(legacyTabRedirectPath('valgomat'), `${base}/partiene`);
  assert.equal(legacyTabRedirectPath('innstillinger'), `${base}/hjertesaker`);
  assert.equal(legacyTabRedirectPath('preferanser'), minSideSettingsHref('preferanser'));
  assert.equal(legacyTabRedirectPath('varsler'), minSideSettingsHref('varsler'));
  assert.equal(legacyTabRedirectPath('min-data'), minSideSettingsHref('personvern'));
  assert.equal(legacyTabRedirectPath('stemmer-og-meninger'), `${base}/mine-holdninger`);
  assert.equal(legacyTabRedirectPath('unknown'), null);

  setStemmePlusPaused(true);
  assert.equal(legacyTabRedirectPath('stemme-plus'), minSideSettingsHref('personvern'));
  assert.equal(legacyTabRedirectPath('nokler'), minSideSettingsHref('personvern'));

  setStemmePlusPaused(false);
  assert.equal(legacyTabRedirectPath('stemme-plus'), minSideSettingsHref('stemme-plus'));
  assert.equal(legacyTabRedirectPath('nokler'), minSideSettingsHref('stemme-plus'));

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
});

test('resolveProfileTab maps legacy ids to current tabs', () => {
  assert.equal(resolveProfileTab('historikk'), 'mine-holdninger');
  assert.equal(resolveProfileTab('valgomat'), 'partiene');
  assert.equal(resolveProfileTab('varsler'), 'innstillinger');
  assert.equal(resolveProfileTab('stemme-plus'), 'innstillinger');
  assert.equal(resolveProfileTab(null), null);
});

test('legacy settings tabs resolve to settings sections', () => {
  assert.equal(resolveLegacyProfileSettingsSection('varsler'), 'varsler');
  assert.equal(resolveLegacyProfileSettingsSection('nokler'), 'stemme-plus');
  assert.equal(resolveLegacyProfileSettingsSection('historikk'), null);
});

test('minSideSectionHref keeps legacy section ids working', () => {
  assert.equal(minSideSectionHref('stemmer-og-meninger'), `${base}/mine-holdninger`);
  assert.equal(minSideSectionHref('varsler'), minSideSettingsHref('varsler'));
  assert.equal(minSideSectionHref('personvern'), minSideSettingsHref('personvern'));
});

test('resolveMinSideSectionId maps old paths to current section ids', () => {
  assert.equal(resolveMinSideSectionId(base), 'paavirkning');
  assert.equal(resolveMinSideSectionId(`${base}/stemmer-og-meninger`), 'mine-holdninger');
  assert.equal(resolveMinSideSectionId(`${base}/varsler`), 'innstillinger');
  assert.equal(resolveMinSideSectionId(`${base}/innstillinger`), 'innstillinger');
});