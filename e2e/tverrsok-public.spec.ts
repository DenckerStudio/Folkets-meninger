import { test, expect } from '@playwright/test';

test.describe('Offentlig tverrsøk', () => {
  test('utlogget besøkende når /dashboard/sok uten innlogging', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      if (text.includes('Formbricks') || text.includes('web.umd.cjs') || text.includes('ORB')) {
        consoleErrors.push(text);
      }
    });

    const res = await page.goto('/dashboard/sok');
    expect(res?.status()).toBeLessThan(500);
    await expect(page).not.toHaveURL(/auth\/login/);
    await expect(page.getByLabel('Søk på tvers')).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('/sok redirecter til /dashboard/sok', async ({ page }) => {
    await page.goto('/sok');
    await expect(page).toHaveURL(/\/dashboard\/sok/);
    await expect(page).not.toHaveURL(/auth\/login/);
  });
});
test('tverrsøk distinguishes pending, error, disabled, filtered and real empty results without stale hits', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let releaseOld!: () => void;
  let oldStarted!: () => void;
  const pendingOld = new Promise<void>(resolve => { releaseOld = resolve; });
  const oldRequest = new Promise<void>(resolve => { oldStarted = resolve; });
  const hit = (id: string, title: string, kind = 'sak') => ({
    id, title, kind, href: '/dashboard/sak/123', sourceLabel: 'Syntetisk kilde', excerpt: 'Syntetisk innhold',
  });
  await page.route('**/api/dashboard/tverrsok?**', async route => {
    const q = new URL(route.request().url()).searchParams.get('q');
    if (q === 'gammelt') {
      oldStarted();
      await pendingOld;
      await route.fulfill({ json: { ok: true, mode: 'meilisearch', hits: [hit('old', 'Gammelt resultat')] } }).catch(() => {});
    } else if (q === 'nytt') {
      await route.fulfill({ json: { ok: true, mode: 'meilisearch', hits: [hit('new', 'Nytt resultat')] } });
    } else if (q === 'feil') {
      await route.fulfill({ status: 503, json: { ok: false, mode: 'error', hits: [] } });
    } else if (q === 'avslått') {
      await route.fulfill({ status: 503, json: { ok: false, mode: 'disabled', hits: [] } });
    } else {
      await route.fulfill({ json: { ok: true, mode: 'meilisearch', hits: [] } });
    }
  });
  await page.goto('/dashboard/sok');
  const consentBanner = page.getByTestId('formbricks-consent-banner');
  if (process.env.NEXT_PUBLIC_FORMBRICKS_WORKSPACE_ID?.trim() || await consentBanner.isVisible()) {
    await expect(consentBanner).toBeVisible();
    await consentBanner.getByRole('button', { name: 'Nei takk', exact: true }).click();
    await expect(consentBanner).toHaveCount(0);
  }
  const input = page.getByLabel('Søk på tvers');
  await expect(page.getByText('Hva vil du finne?')).toBeVisible();
  await input.fill('gammelt');
  await oldRequest;
  await expect(page.getByText('Søker …', { exact: true })).toBeVisible();
  await input.fill('nytt');
  await expect(page.getByRole('heading', { name: 'Nytt resultat' })).toBeVisible();
  releaseOld();
  await expect(page.getByText('Gammelt resultat')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Nytt resultat' })).toBeVisible();
  await page.getByRole('group', { name: 'Filtrer treff på type' }).getByRole('button', { name: /^Høringer/ }).click();
  await expect(page.getByText('Ingen treff i valgt kategori. Prøv alle typer.')).toBeVisible();
  await page.getByRole('button', { name: 'Vis alle typer' }).click();
  await expect(page.getByRole('heading', { name: 'Nytt resultat' })).toBeVisible();
  await input.fill('feil');
  await expect(page.getByText('Kunne ikke gjennomføre søket')).toBeVisible();
  await expect(page.getByText(/Ingen treff for/)).toHaveCount(0);
  await input.fill('avslått');
  await expect(page.getByText('Tverrsøk er midlertidig utilgjengelig')).toBeVisible();
  await input.fill('tomt');
  await expect(page.getByText('Ingen treff for «tomt»')).toBeVisible();
  await input.fill('');
  await expect(page.getByText('Hva vil du finne?')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2)).toBe(true);
});
