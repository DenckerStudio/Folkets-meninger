import { expect, test, type Page } from '@playwright/test';

const canonicalProfile = '/dashboard/min-side';
const fixturePath = (path: string) => `/profile-e2e?path=${encodeURIComponent(path)}`;

async function assertNoHorizontalOverflow(page: Page) {
  await expect.poll(async () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2)).toBe(true);
  const fixture = page.getByTestId('profile-layout-fixture');
  await expect.poll(async () => fixture.evaluate((el) => el.scrollWidth <= el.clientWidth + 2)).toBe(true);
}

for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
  test(`synthetic profile: one responsive nav and real profile/setting paths (${viewport.width}px)`, async ({ page }) => {
    // Links retain their real href in the rendered profile cards, but authenticated pages and
    // private APIs must never be requested by the isolated fixture, even via automatic prefetch.
    const privateRequests: string[] = [];
    await page.route('**/dashboard/**', (route) => route.abort());
    await page.route('**/api/user/**', (route) => { privateRequests.push(route.request().url()); return route.abort(); });
    await page.route('**/api/notifications/**', (route) => { privateRequests.push(route.request().url()); return route.abort(); });
    await page.route('**/api/notifications', (route) => { privateRequests.push(route.request().url()); return route.abort(); });
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/profile-e2e');


    // The CI browser has feedback surveys enabled. A first-time visitor must explicitly
    // resolve the consent banner; on mobile it otherwise covers the save button.
    // This is a real click in the isolated synthetic browser context (no real user consent).
    const feedbackBanner = page.getByTestId('formbricks-consent-banner');
    const feedbackConfigured = Boolean(process.env.NEXT_PUBLIC_FORMBRICKS_WORKSPACE_ID?.trim() ||
      process.env.NEXT_PUBLIC_FORMBRICKS_ENVIRONMENT_ID?.trim());
    if (feedbackConfigured || await feedbackBanner.isVisible()) {
      await expect(feedbackBanner).toBeVisible();
      await Promise.all([
        page.waitForEvent('load'),
        feedbackBanner.getByRole('button', { name: 'Nei takk', exact: true }).click(),
      ]);
      await expect(feedbackBanner).toHaveCount(0);
      await expect.poll(() => page.evaluate(() => window.localStorage.getItem('fm-formbricks-feedback-consent'))).toBe('denied');
    }

    const fixture = page.getByTestId('profile-layout-fixture');
    await expect(fixture).toBeVisible();
    const mainNav = fixture.getByRole('navigation', { name: 'Min profil', exact: true });
    await expect(mainNav).toHaveCount(1);
    await expect(mainNav.getByRole('link')).toHaveCount(5);
    await expect(mainNav.locator('[aria-current="page"]')).toHaveCount(1);
    await expect(mainNav.getByRole('link', { name: 'Min påvirkning' })).toHaveAttribute('aria-current', 'page');
    await expect(fixture.getByRole('tablist')).toHaveCount(0);
    await expect(fixture.getByRole('heading', { name: 'Min profil', level: 1 })).toHaveCount(1);
    await expect(fixture.getByRole('heading', { name: 'Syntetisk profilbruker med et uvanlig langt visningsnavn' })).toBeVisible();
    await expect(fixture.getByText('private-profile-fixture@example.invalid', { exact: true })).toHaveCount(0);
    await expect(fixture.getByText('PRIVATE_FIXTURE_MARKER', { exact: true })).toHaveCount(0);
    await expect(fixture.getByText('67 %', { exact: true })).toBeVisible();
    await expect(fixture.getByText('En syntetisk sak med en lang tittel som må brytes over flere linjer på små skjermer', { exact: true })).toBeVisible();
    for (const link of await mainNav.getByRole('link').all()) {
      await expect(link).toBeVisible();
      expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
    await assertNoHorizontalOverflow(page);

    const privacyLink = fixture.getByRole('link', { name: 'Profil og personvern', exact: true });
    const privacyPath = `${canonicalProfile}/innstillinger?del=personvern`;
    await expect(privacyLink).toHaveAttribute('href', privacyPath);
    await privacyLink.click();
    await expect(page).toHaveURL((url) => url.searchParams.get('path') === privacyPath);
    await expect(mainNav.getByRole('link', { name: 'Innstillinger' })).toHaveAttribute('aria-current', 'page');
    const settingsNav = fixture.getByRole('navigation', { name: 'Innstillingsseksjoner' });
    await expect(settingsNav).toHaveCount(1);
    await expect(settingsNav.locator('[aria-current="page"]')).toHaveCount(1);
    await expect(settingsNav.getByRole('link', { name: 'Personvern og konto' })).toHaveAttribute('aria-current', 'page');
    await expect(fixture.getByRole('heading', { name: 'Dine opplysninger' })).toBeVisible();
    await expect(fixture.getByRole('link', { name: 'Be om innsyn eller kopi' })).toHaveAttribute('href', '/innspill?kategori=personvern');
    await expect(fixture.getByRole('link', { name: 'Les personvernerklæringen' })).toHaveAttribute('href', '/personvern');
    await expect(fixture.getByRole('link', { name: 'Slett kontoen min' })).toHaveAttribute('href', '#slett-konto');
    await expect(fixture.locator('#slett-konto')).toHaveCount(1);
    await expect(fixture.getByRole('button', { name: 'Slett konto (deaktivert)' })).toBeDisabled();
    await assertNoHorizontalOverflow(page);

    const varslerPath = `${canonicalProfile}/innstillinger?del=varsler`;
    await expect(settingsNav.getByRole('link', { name: 'Varsler' })).toHaveAttribute('href', fixturePath(varslerPath));
    await settingsNav.getByRole('link', { name: 'Varsler' }).click();
    await expect(page).toHaveURL((url) => url.searchParams.get('path') === varslerPath);
    await expect(settingsNav.getByRole('link', { name: 'Varsler' })).toHaveAttribute('aria-current', 'page');
    await expect(fixture.getByRole('heading', { name: 'Varsler', exact: true })).toBeVisible();
    await expect(fixture.getByRole('heading', { name: 'E-postvarsler' })).toBeVisible();
    await fixture.getByRole('button', { name: 'Lagre varsler' }).click();
    await expect(fixture.getByText('Kun syntetisk valg. Ingenting er lagret.')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await mainNav.getByRole('link', { name: 'Mine holdninger' }).click();
    await expect(mainNav.getByRole('link', { name: 'Mine holdninger' })).toHaveAttribute('aria-current', 'page');
    await expect(settingsNav).toHaveCount(0);
    await expect(fixture.getByRole('heading', { name: 'Siste stemmer' })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    expect(privateRequests).toEqual([]);
  });
}
