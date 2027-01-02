import { test, expect } from '@playwright/test';

const SAK_WITH_DATA = '200192';

test.describe('Sak — én del-knapp og modal', () => {
  test('kun Del sak øverst; modal med delevalg; ingen duplikat-Del i holdningskortet', async ({
    page,
  }) => {
    test.setTimeout(120_000);

    const res = await page.goto(`/dashboard/sak/${SAK_WITH_DATA}`, {
      waitUntil: 'domcontentloaded',
      timeout: 120_000,
    });
    test.skip(res?.status() === 404, `Sak ${SAK_WITH_DATA} utilgjengelig`);

    await expect(page.getByRole('heading', { name: 'Hva er din holdning?' })).toBeVisible({
      timeout: 60_000,
    });

    const stanceSection = page.locator('#sak-holdning');
    await expect(stanceSection.getByText('Tips andre om saken')).toHaveCount(0);
    await expect(stanceSection.getByRole('button', { name: 'Kopier lenke' })).toHaveCount(0);
    await expect(stanceSection.getByRole('link', { name: 'Del på X' })).toHaveCount(0);

    const shareTriggers = page.getByTestId('sak-share-trigger');
    await expect(shareTriggers).toHaveCount(1);
    await expect(shareTriggers.first()).toBeVisible();

    await shareTriggers.first().click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('button', { name: 'Kopier lenke' })).toBeVisible({ timeout: 30_000 });
    await expect(dialog.getByRole('heading', { name: 'Del saken' })).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'X' })).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'Bluesky' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden({ timeout: 10_000 });

    await stanceSection.locator('[data-stance-choice="enig"]').click();
    await expect(page.getByText('Takk for at du sa din mening')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Del saken' })).toHaveCount(0);
    await expect(page.getByTestId('sak-share-trigger')).toHaveCount(1);
    await expect(stanceSection.getByRole('button', { name: 'Kopier lenke' })).toHaveCount(0);
  });
});

test('sakssiden prioriterer tittel og forståelse, med tilgjengelige detaljer på mobil og desktop', async ({ page }) => {
  test.setTimeout(180_000);
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    const response = await page.goto(`/dashboard/sak/${SAK_WITH_DATA}`, {
      waitUntil: 'domcontentloaded', timeout: 120_000,
    });
    test.skip(response?.status() === 404, `Sak ${SAK_WITH_DATA} utilgjengelig`);
    const title = page.locator('#sak-tittel');
    const status = page.getByRole('region', { name: 'Saksstatus' });
    const summary = page.getByRole('region', { name: 'Kort fortalt' });
    const stance = page.locator('#sak-holdning');
    await expect(title).toBeVisible({ timeout: 60_000 });
    await expect(status).toBeVisible();
    await expect(summary).toBeVisible();
    await expect(stance).toBeVisible();
    const ordered = await page.evaluate(() => {
      const selectors = ['#sak-tittel', 'section[aria-label="Saksstatus"]', 'section[aria-label="Kort fortalt"]', '#sak-holdning'];
      const tops = selectors.map((selector) => document.querySelector(selector)!.getBoundingClientRect().top);
      return tops.every((top, index) => index === 0 || top > tops[index - 1]);
    });
    expect(ordered).toBe(true);
    const details = page.locator('details').filter({ has: page.locator('summary', { hasText: 'Saksdetaljer, saksgang og lyd' }) });
    await expect(details).not.toHaveAttribute('open', '');
    await details.locator('summary').click();
    await expect(details).toHaveAttribute('open', '');
    await expect(details.getByRole('heading', { name: 'Hvor er saken nå?' })).toBeVisible();
    await details.locator('summary').click();
    await expect(details).not.toHaveAttribute('open', '');
    await expect(page.getByRole('link', { name: 'Se på stortinget.no' })).toBeVisible();
    const navigation = page.getByRole('navigation', { name: 'Hopp til deler av saksbriefen' });
    await expect(navigation).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Hopp til deler av saksbriefen' })).toHaveCount(1);
    await expect(page.getByRole('tablist', { name: 'Sakfaner' })).toHaveCount(0);
    // The overview used to have a second row of anchor chips on mobile,
    // plus a redundant table of contents sidebar on desktop.
    await expect(page.locator('nav[aria-label="Hopp til seksjon"]')).toHaveCount(0);
    await expect(page.locator('nav[aria-label="Innhold i oversikten"]')).toHaveCount(0);
    await expect(page.getByText('Hopp til seksjon', { exact: true })).toHaveCount(0);
    await expect(navigation.getByRole('link', { name: 'Oversikt' })).toBeVisible();
    await expect(navigation.getByRole('link', { name: 'Stortinget' })).toBeVisible();
    await expect(navigation.getByRole('link', { name: 'Konsekvens' })).toHaveCount(0);
    await expect(navigation.getByRole('link', { name: 'For meg' })).toHaveCount(0);
    await expect(navigation.getByRole('link', { name: 'Dokumenter' })).toHaveAttribute('href', `/dashboard/sak/${SAK_WITH_DATA}?fane=dokumenter#saksbrief-dokumenter`);
    await expect(navigation.getByRole('link', { name: 'Diskusjon' })).toHaveAttribute('href', `/dashboard/sak/${SAK_WITH_DATA}?fane=diskusjon#saksbrief-dokumenter`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
    await navigation.getByRole('link', { name: 'Dokumenter' }).click();
    await expect(page.locator('#sak-fane-dokumenter')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('#sak-fane-dokumenter')).toBeInViewport({ timeout: 15_000 });
    await expect(page.getByRole('navigation', { name: 'Hopp til deler av saksbriefen' })).toBeInViewport({ ratio: 0.5 });
    await expect(page.getByRole('navigation', { name: 'Hopp til deler av saksbriefen' }).getByRole('link', { name: 'Dokumenter' })).toHaveAttribute('aria-current', 'location');
    await expect(page.getByRole('tablist', { name: 'Sakfaner' })).toHaveCount(0);
    await page.getByRole('navigation', { name: 'Hopp til deler av saksbriefen' }).getByRole('link', { name: 'Diskusjon' }).click();
    await expect(page.locator('#sak-fane-diskusjon')).toBeVisible({ timeout: 60_000 });
    await page.getByRole('navigation', { name: 'Hopp til deler av saksbriefen' }).getByRole('link', { name: 'Oversikt' }).click();
    await expect(page.locator('#sak-fane-oversikt')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('tablist', { name: 'Sakfaner' })).toHaveCount(0);
    // The overview used to have a second row of anchor chips on mobile,
    // plus a redundant table of contents sidebar on desktop.
    await expect(page.locator('nav[aria-label="Hopp til seksjon"]')).toHaveCount(0);
    await expect(page.locator('nav[aria-label="Innhold i oversikten"]')).toHaveCount(0);
    await expect(page.getByText('Hopp til seksjon', { exact: true })).toHaveCount(0);
    // The canonical query route must continue to work without secondary chips.
    await page.goto(`/dashboard/sak/${SAK_WITH_DATA}?fane=dokumenter`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#sak-fane-dokumenter')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('navigation', { name: 'Hopp til deler av saksbriefen' }).getByRole('link', { name: 'Dokumenter' })).toHaveAttribute('aria-current', 'location');
    // Read only; no votes, comments or report submission.
  }
});


test('case 200614 does not present the three observed unrelated draft suggestions as related cases', async ({ page }) => {
  test.setTimeout(120_000);
  const response = await page.goto('/dashboard/sak/200614', { waitUntil: 'domcontentloaded', timeout: 120_000 });
  test.skip(response?.status() === 404, 'Sak 200614 utilgjengelig i testdatabasen');
  await expect(page.locator('#sak-tittel')).toBeVisible({ timeout: 60_000 });
  const disclosure = page.locator('details').filter({
    has: page.locator('summary', { hasText: 'Relaterte saker og partiprogram' }),
  });
  if (await disclosure.count()) {
    await disclosure.locator('summary').click();
    await expect(disclosure).toHaveAttribute('open', '');
    for (const id of ['104480', '105078', '105259']) {
      await expect(disclosure.locator(`a[href="/dashboard/sak/${id}"]`)).toHaveCount(0);
    }
    // Any surviving curated case suggestion must visibly explain its source grounding.
    const sourceHeading = disclosure.getByRole('heading', { name: 'Mulig relaterte saker' });
    if (await sourceHeading.count()) {
      await expect(disclosure.getByText('Felles nøkkelord:', { exact: false }).first()).toBeVisible();
      await expect(disclosure.getByRole('link', { name: 'Relatert sak hos Stortinget' }).first()).toBeVisible();
    }
  }
  // No vote, login or changes. Missing verifiable evidence may legitimately hide the disclosure.
});
