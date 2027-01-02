import { test, expect } from '@playwright/test';

test.describe('Politiker profiles', () => {
  test('politikere directory uses clickable cards and wrapped party pills', async ({ page }) => {
    const res = await page.goto('/dashboard/politikere');
    expect(res?.status()).toBeLessThan(500);

    await expect(page.getByRole('heading', { name: /^Politikere$/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Miljøpartiet De Grønne/i })).toBeVisible();
    const profileLink = page.getByRole('link', { name: /Åpne profilen til/i }).first();
    await expect(profileLink).toBeVisible();
    await expect(profileLink).not.toContainText(/Se profil/i);
  });

  test('Jonas Gahr Støre profile loads with horizontal tabs and consistent spørsmål count', async ({
    page,
  }) => {
    const res = await page.goto('/dashboard/politikere/JGS');
    expect(res?.status()).toBeLessThan(500);

    await expect(page.getByRole('heading', { name: /Jonas Gahr Støre/i })).toBeVisible();
    await expect(page.getByText(/^I regjering$/)).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Politikerseksjoner' })).toBeVisible();
    const sectionNav = page.getByRole('navigation', { name: 'Politikerseksjoner' });
    await expect(sectionNav.getByRole('link', { name: /Saker & forslag/i })).toBeVisible();
    const sporsmalTab = sectionNav.getByRole('link', { name: /Spørsmål & svar/i });
    await expect(sporsmalTab).toBeVisible();
    await expect(sectionNav.getByRole('link', { name: 'Oversikt' })).toHaveAttribute('aria-current', 'page');
    await expect(sporsmalTab).toHaveAttribute('href', '/dashboard/politikere/JGS?tab=sporsmal');
    await expect(page.getByRole('tablist', { name: 'Politikerseksjoner' })).toHaveCount(0);
    expect(await sporsmalTab.evaluate((element) => element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);

    const tabBadge = await sporsmalTab.locator('span.rounded-full').last().textContent();
    const kpiCount = await page
      .getByText('Spørsmål i sesjon', { exact: true })
      .locator('..')
      .locator('> div')
      .first()
      .textContent();
    if (tabBadge?.trim() && kpiCount?.trim()) {
      expect(tabBadge.trim()).toBe(kpiCount.trim());
    }

    await expect(page.getByRole('link', { name: /^Se stemmer$/i })).toHaveCount(0);
    await expect(page.getByText(/Om rollen:/i)).toHaveCount(0);
    await expect(page.getByText(/I regjeringen nå/i)).toHaveCount(0);
  });

  test('politiker with representantforslag shows sak list', async ({ page }) => {
    await page.goto('/dashboard/politikere/GEIRAJ?tab=saker');
    await expect(page.getByRole('heading', { name: /Geir Jørgensen/i })).toBeVisible();
    await expect(page.getByText(/Representantforslag/i)).toBeVisible();
    const sakLinks = page.locator('a[href^="/dashboard/sak/"]');
    await expect(sakLinks.first()).toBeVisible({ timeout: 15_000 });
  });

  test('politician status API returns JSON for anonymous users', async ({ request }) => {
    const res = await request.get('/api/user/politician-status');
    expect(res.ok()).toBeTruthy();
    const json = await res.json();
    expect(json).toEqual({ isVerified: false });
  });

  test('politician response API rejects unauthenticated posts', async ({ request }) => {
    const res = await request.post('/api/politician/response', {
      data: { stortinget_issue_id: '200027', content: 'Test' },
    });
    expect(res.status()).toBe(401);
  });

  test('sak page shows history back button', async ({ page }) => {
    await page.goto('/dashboard/saker');
    await page.goto('/dashboard/sak/200027');
    await expect(page.getByRole('button', { name: 'Tilbake' })).toBeVisible();
  });
});
