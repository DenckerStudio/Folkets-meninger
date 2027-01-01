import { test, expect, devices } from '@playwright/test';
import { tryE2eCookieLogin } from './fixtures/e2e-cookie-login';

const DESKTOP_TOUR = { width: 1440, height: 900 };
const MOBILE_TOUR = { width: 390, height: 844 };

async function mockOnboardingApis(page: import('@playwright/test').Page) {
  await page.route('**/api/user/onboarding', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        json: {
          needs_onboarding: false,
          onboarding: { tourCompleted: false },
        },
      });
      return;
    }
    await route.fulfill({ json: { success: true } });
  });

  await page.route('**/api/user/personalization**', async (route) => {
    const method = route.request().method();
    if (method === 'GET') {
      await route.fulfill({
        json: {
          personalization: {
            topic_interests: ['Justis'],
            political_knowledge: 2,
            usage_purposes: ['vote'],
            updated_at: null,
          },
        },
      });
      return;
    }
    if (method === 'DELETE') {
      await route.fulfill({ json: { ok: true } });
      return;
    }
    const body = route.request().postDataJSON() as Record<string, unknown>;
    if (
      body &&
      ('political_knowledge' in body || 'topic_interests' in body || 'usage_purposes' in body)
    ) {
      await route.fulfill({
        json: {
          ok: true,
          personalization: {
            topic_interests: Array.isArray(body.topic_interests) ? body.topic_interests : [],
            political_knowledge:
              typeof body.political_knowledge === 'number' ? body.political_knowledge : null,
            usage_purposes: Array.isArray(body.usage_purposes) ? body.usage_purposes : [],
            updated_at: new Date().toISOString(),
          },
        },
      });
      return;
    }
    await route.fulfill({ status: 400, json: { error: 'bad body' } });
  });

  await page.route('**/api/signup-attribution', async (route) => {
    await route.fulfill({ json: { ok: true } });
  });
}

async function expectScrollUnlocked(page: import('@playwright/test').Page) {
  await expect
    .poll(async () => page.evaluate(() => document.body.style.overflow))
    .not.toBe('hidden');
}

async function expectPopoverDoesNotOverlapTarget(page: import('@playwright/test').Page) {
  const overlaps = await page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    const popover = dialog?.querySelector('[role="document"]');
    const highlight = dialog?.querySelector('.border-brand');
    if (!popover || !highlight) return false;
    const a = popover.getBoundingClientRect();
    const b = highlight.getBoundingClientRect();
    return !(
      a.right <= b.left ||
      b.right <= a.left ||
      a.bottom <= b.top ||
      b.bottom <= a.top
    );
  });
  expect(overlaps).toBe(false);
}

async function walkFullTour(page: import('@playwright/test').Page) {
  await expect(page.getByRole('dialog')).toBeVisible();
  let sawBlogg = false;
  let sawMinSide = false;

  for (let step = 0; step < 16; step += 1) {
    await expect(page.locator('[role="dialog"] .border-brand').first()).toBeVisible({
      timeout: 25_000,
    });
    await expectPopoverDoesNotOverlapTarget(page);

    const title = await page.locator('#product-tour-title').textContent();
    if (title?.includes('Blogg')) {
      await expect(page).toHaveURL(/\/blogg/, { timeout: 15_000 });
      sawBlogg = true;
    }
    if (title?.includes('Min side')) {
      await expect(page).toHaveURL(/\/dashboard\/min-side\/innstillinger/, { timeout: 15_000 });
      sawMinSide = true;
    }

    const ferdig = page.getByRole('button', { name: 'Ferdig' });
    if (await ferdig.isVisible()) {
      await ferdig.click();
      break;
    }
    await page.getByRole('button', { name: 'Neste' }).click();
  }

  expect(sawBlogg).toBe(true);
  expect(sawMinSide).toBe(true);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expectScrollUnlocked(page);
}

test.describe('Onboarding og omvisning', () => {
  test('spørsmål: hopp over alle og fullfør', async ({ page }) => {
    await mockOnboardingApis(page);
    const loggedIn = await tryE2eCookieLogin(page);
    test.skip(!loggedIn, 'Mangler E2E-innlogging i .env.test');

    await page.goto('/auth/onboarding?next=%2Fdashboard%2Fsaker');
    await expect(page.getByRole('button', { name: 'Fortsett' })).toBeVisible();
    await page.getByRole('button', { name: 'Fortsett' }).click();
    await page.getByRole('button', { name: 'Hopp over alle' }).click();
    await expect(page).toHaveURL(/dashboard\/saker/);
  });

  test('registrering: siste spørsmål lagres', async ({ page }) => {
    let patchBody: Record<string, unknown> | null = null;
    let attributionBody: Record<string, unknown> | null = null;

    await page.route('**/api/user/onboarding', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          json: { needs_onboarding: true, onboarding: { tourCompleted: false } },
        });
        return;
      }
      await route.fulfill({ json: { success: true } });
    });

    await page.route('**/api/user/personalization**', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          json: {
            personalization: {
              topic_interests: [],
              political_knowledge: null,
              usage_purposes: [],
              updated_at: null,
            },
          },
        });
        return;
      }
      if (route.request().method() === 'PATCH') {
        patchBody = route.request().postDataJSON() as Record<string, unknown>;
        await route.fulfill({
          json: {
            ok: true,
            personalization: {
              topic_interests: [],
              political_knowledge: null,
              usage_purposes: [],
              updated_at: new Date().toISOString(),
            },
          },
        });
        return;
      }
      await route.fulfill({ json: { ok: true } });
    });

    await page.route('**/api/signup-attribution', async (route) => {
      attributionBody = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({ json: { ok: true } });
    });

    const loggedIn = await tryE2eCookieLogin(page);
    test.skip(!loggedIn, 'Mangler E2E-innlogging i .env.test');

    await page.goto('/auth/onboarding');
    await page.getByRole('button', { name: 'Fortsett' }).click();
    for (let i = 0; i < 5; i += 1) {
      await page.getByRole('button', { name: 'Hopp over' }).click();
    }
    await page.getByRole('button', { name: '25-34' }).click();
    await page.getByRole('button', { name: 'Lagre og fortsett' }).click();

    await expect.poll(() => patchBody?.political_knowledge).toBeUndefined();
    await expect.poll(() => attributionBody?.age_group).toBe('25-34');
    await expect(page).toHaveURL(/dashboard/);
  });
});

test.describe('Produktomvisning', () => {
  test.beforeEach(async ({ page }) => {
    await mockOnboardingApis(page);
    const loggedIn = await tryE2eCookieLogin(page);
    test.skip(!loggedIn, 'Mangler E2E-innlogging i .env.test');
  });

  test('full omvisning desktop 1440x900', async ({ page }) => {
    await page.setViewportSize(DESKTOP_TOUR);
    await page.goto('/dashboard/saker?tour=1');
    await walkFullTour(page);
  });

  test('full omvisning mobil 390x844', async ({ page }) => {
    await page.setViewportSize(MOBILE_TOUR);
    await page.goto('/dashboard/saker?tour=1');
    await walkFullTour(page);
  });

  test('hopp over frigjør scroll desktop', async ({ page }) => {
    await page.setViewportSize(DESKTOP_TOUR);
    await page.goto('/dashboard/saker?tour=1');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Hopp over' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expectScrollUnlocked(page);
  });

  test('escape frigjør scroll desktop', async ({ page }) => {
    await page.setViewportSize(DESKTOP_TOUR);
    await page.goto('/dashboard/saker?tour=1');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expectScrollUnlocked(page);
  });

  test('start omvisning på nytt fra innstillinger', async ({ page }) => {
    await page.setViewportSize(DESKTOP_TOUR);
    await page.goto('/dashboard/min-side/innstillinger');
    await page.getByRole('button', { name: 'Start omvisningen på nytt' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expectScrollUnlocked(page);
  });
});

test.describe('Min profil — responsiv navigasjon', () => {
  test('viser én navigasjon og direkte tilgang til personvern på mobil og desktop', async ({ page }) => {
    test.setTimeout(120_000);
    await mockOnboardingApis(page);
    const loggedIn = await tryE2eCookieLogin(page);
    test.skip(!loggedIn, 'Mangler E2E-innlogging i .env.test');

    for (const viewport of [MOBILE_TOUR, DESKTOP_TOUR]) {
      await page.setViewportSize(viewport);
      await page.goto('/dashboard/min-side');
      const nav = page.getByRole('navigation', { name: 'Min profil', exact: true });
      await expect(nav).toHaveCount(1);
      await expect(page.getByRole('tablist', { name: 'Min profil' })).toHaveCount(0);
      await expect(page.getByRole('heading', { name: 'Min profil', exact: true })).toBeVisible();
      await expect(nav.getByRole('link', { name: 'Min påvirkning' })).toHaveAttribute('aria-current', 'page');
      await expect(nav.getByRole('link', { name: 'Mine holdninger' })).toBeVisible();
      await expect(nav.getByRole('link', { name: 'Hjertesaker' })).toBeVisible();
      await expect(nav.getByRole('link', { name: 'Innstillinger' })).toBeVisible();
      await expect(page.getByRole('region', { name: 'Din konto' })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);

      // Navigate to the existing account controls, without mutating anything.
      await page.getByRole('link', { name: 'Profil og personvern' }).click();
      await expect(page).toHaveURL(/\/dashboard\/min-side\/innstillinger\?del=personvern/);
      await expect(page.getByRole('navigation', { name: 'Innstillingsseksjoner' }).getByRole('link', { name: 'Personvern og konto' })).toHaveAttribute('aria-current', 'page');
      await expect(page.getByRole('heading', { name: 'Samtykke til politiske holdninger' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Offentlig profil' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Be om innsyn eller kopi' })).toHaveAttribute('href', /kategori=personvern/);
      await expect(page.getByRole('link', { name: 'Slett kontoen min', exact: true })).toHaveAttribute('href', '#slett-konto');
      await expect(page.locator('#slett-konto').getByRole('heading', { name: 'Slett kontoen min' })).toBeVisible();
      // Never click a consent, save, or deletion control.
    }
  });
});
