import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  buildMinSideMainNavItems,
  isMinSidePath,
  legacyMinSideRedirectFromSearchParams,
  legacyTabRedirectPath,
  minSideSectionHref,
  resolveMinSideSectionId,
} from '@/lib/min-side/sections';
import { minSideSettingsHref } from '@/lib/min-side/settings';
import { routes } from '@/lib/routes';

const base = routes.minSide;

const prevFmPaused = process.env.FM_STEMME_PLUS_PAUSED;
const prevPublicPaused = process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED;

function setStemmePlusPaused(paused: boolean) {
  const value = paused ? '1' : '0';
  process.env.FM_STEMME_PLUS_PAUSED = value;
  process.env.NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED = value;
}

function restoreStemmePlusPausedEnv() {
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
}

test('min-side main nav has påvirkning, holdninger, hjertesaker and valgomat tab', () => {
  const ids = buildMinSideMainNavItems().map((item) => item.id);
  assert.deepEqual(ids, ['paavirkning', 'mine-holdninger', 'hjertesaker', 'partiene']);
});

test('resolveMinSideSectionId marks sub-routes active', () => {
  assert.equal(resolveMinSideSectionId(base), 'paavirkning');
  assert.equal(resolveMinSideSectionId(`${base}/mine-holdninger`), 'mine-holdninger');
  assert.equal(resolveMinSideSectionId(`${base}/innstillinger`), 'innstillinger');
  assert.equal(resolveMinSideSectionId(`${base}/varsler`), 'innstillinger');
});

test('legacy tab query maps to canonical paths', () => {
  assert.equal(legacyTabRedirectPath('historikk'), `${base}/mine-holdninger`);
  assert.equal(legacyTabRedirectPath('preferanser'), minSideSettingsHref('preferanser'));
  assert.equal(legacyTabRedirectPath('min-data'), minSideSettingsHref('personvern'));
  assert.equal(legacyTabRedirectPath('unknown'), null);

  setStemmePlusPaused(true);
  assert.equal(legacyTabRedirectPath('stemme-plus'), minSideSettingsHref('personvern'));
  assert.equal(legacyTabRedirectPath('nokler'), minSideSettingsHref('personvern'));

  setStemmePlusPaused(false);
  assert.equal(legacyTabRedirectPath('stemme-plus'), minSideSettingsHref('stemme-plus'));
  assert.equal(legacyTabRedirectPath('nokler'), minSideSettingsHref('stemme-plus'));

  restoreStemmePlusPausedEnv();
});

test('isMinSidePath covers overview and nested routes', () => {
  assert.equal(isMinSidePath(base), true);
  assert.equal(isMinSidePath(`${base}/innstillinger`), true);
  assert.equal(isMinSidePath(routes.saker), false);
});

test('legacy searchParams redirect preserves checkout and tour', () => {
  setStemmePlusPaused(true);
  assert.equal(
    legacyMinSideRedirectFromSearchParams({ tab: 'stemme-plus', checkout: 'success' }),
    `${base}/innstillinger?del=personvern&checkout=success`,
  );

  setStemmePlusPaused(false);
  assert.equal(
    legacyMinSideRedirectFromSearchParams({ tab: 'stemme-plus', checkout: 'success' }),
    `${base}/innstillinger?del=stemme-plus&checkout=success`,
  );

  assert.equal(
    legacyMinSideRedirectFromSearchParams({ tab: 'varsler', tour: '1' }),
    `${base}/innstillinger?del=varsler&tour=1`,
  );
  assert.equal(legacyMinSideRedirectFromSearchParams({}), null);

  restoreStemmePlusPausedEnv();
});

test('account deletion slot mounts DeleteAccountSettings', () => {
  const src = readFileSync(
    join(process.cwd(), 'components/min-side/account-deletion-slot.tsx'),
    'utf8',
  );
  assert.match(src, /DeleteAccountSettings/);
  assert.doesNotMatch(src, /return null/);
});

test('innstillinger personvern section composes privacy with delete slot', () => {
  const src = readFileSync(
    join(process.cwd(), 'components/min-side/min-side-section-pages.tsx'),
    'utf8',
  );
  assert.match(src, /accountDeletionPlacement="none"/);
  assert.match(src, /AccountDeletionSlot/);
});

test('profile privacy defaults to min-side link instead of inline delete', () => {
  const src = readFileSync(
    join(process.cwd(), 'components/profile/profile-privacy.tsx'),
    'utf8',
  );
  assert.match(src, /accountDeletionPlacement = 'link'/);
  assert.doesNotMatch(src, /DeleteAccountSettings/);
});

test('legacy stemme-plus route redirects to innstillinger', () => {
  const src = readFileSync(
    join(process.cwd(), 'app/dashboard/min-side/stemme-plus/page.tsx'),
    'utf8',
  );
  assert.match(src, /redirect\(/);
  assert.match(src, /stemme-plus/);
});

test('min-side layout header uses semantic theme tokens', () => {
  const src = readFileSync(
    join(process.cwd(), 'components/min-side/min-side-layout.tsx'),
    'utf8',
  );
  assert.doesNotMatch(src, /bg-\[#f7f8fb\]|border-\[#00205b\]/);
  assert.match(src, /ProfileSectionNav/);
  const nav = readFileSync(join(process.cwd(), 'components/min-side/profile-section-nav.tsx'), 'utf8');
  assert.match(nav, /bg-card/);
  assert.match(nav, /border-border/);
  assert.doesNotMatch(src, /role="tablist"/);
});