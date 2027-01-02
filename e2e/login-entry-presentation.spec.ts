import { expect, test } from '@playwright/test';

test.describe('Login entry — presentation only', () => {
  test('guest can understand why to register, return target, age gate and field errors', async ({ page, baseURL }) => {
    test.setTimeout(120_000);
    if (!baseURL) throw new Error('Synthetic presentation test requires local baseURL');
    const localOrigin = new URL(baseURL).origin;
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === localOrigin ? route.continue() : route.abort(),
    );
    const authAttempts: string[] = [];
    const capRedeemAttempts: string[] = [];
    await page.route('**/auth/v1/**', async (route) => {
      if (route.request().method() !== 'GET') authAttempts.push(route.request().method());
      await route.fulfill({ status: 401, json: { error: 'Synthetic guest; no auth requests allowed' } });
    });

    // The existing widget may prefetch a challenge on mount. No actual challenge
    // or proof-of-work is necessary for this presentation-only test.
    await page.route('**/api/cap/challenge**', (route) =>
      route.fulfill({ status: 401, json: { error: 'No human verification in presentation test' } }),
    );
    await page.route('**/api/cap/redeem**', (route) => {
      capRedeemAttempts.push(route.request().method());
      return route.fulfill({ status: 401, json: { error: 'No human verification in presentation test' } });
    });

    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
        await page.setViewportSize(viewport);
        await page.goto('/auth/login?next=%2Fdashboard%2Fsak%2F200614');
        await expect(page.getByRole('heading', { name: 'Logg inn eller registrer deg' })).toBeVisible();
        await expect(page.getByText('Du kan lese saker uten konto.', { exact: false })).toBeVisible();
        await expect(page.getByText('Med konto kan du velge hjertesaker, få varsler og delta i avstemninger.', { exact: false })).toBeVisible();
        await expect(page.getByText('Finn tilbake til sakene du følger.', { exact: true })).toHaveCount(0);
        if (viewport.width >= 1024) {
          await expect(page.getByText('Følg hjertesakene dine', { exact: true })).toBeVisible();
          await expect(page.getByText('Velg temaer du vil følge, og finn relevante saker.', { exact: true })).toBeVisible();
        }
        await expect(page.getByText('Når kontoen er klar, fortsetter du til', { exact: false })).toBeVisible();
        await expect(page.getByText('saken', { exact: true })).toBeVisible();
        await expect(page.getByRole('link', { name: 'personvernerklæringen' })).toBeVisible();
        await expect(page.getByRole('link', { name: 'brukervilkårene' })).toBeVisible();

        const age = page.getByRole('checkbox', { name: 'Jeg bekrefter at jeg er 16 år eller eldre' });
        const send = page.locator('[data-email-otp-send]');
        await expect(age).not.toBeChecked();
        await expect(send).toBeDisabled();
        await expect(page.getByLabel('E-post')).toBeVisible();
        if (await page.locator('[data-google-oauth]').count()) {
          await expect(page.locator('[data-google-oauth]')).toBeDisabled();
        }
        // This is deliberately an invalid email. The actual validation must return
        // before invoking human verification or any authentication endpoint.
        await age.check();
        await page.getByLabel('E-post').fill('invalid');
        await send.click();
        await expect(page.getByRole('alert').filter({ hasText: 'Skriv inn en gyldig e-postadresse.' })).toBeVisible();
        await expect(page.getByLabel('E-post')).toHaveAttribute('aria-invalid', 'true');
        await expect(page.getByLabel('E-post')).toHaveAttribute('aria-describedby', 'login-email-error');

        await page.getByRole('button', { name: 'Har du passord fra før? Logg inn med passord' }).click();
        await expect(page.getByLabel('Passord', { exact: true })).toBeVisible();
        await expect(page.getByRole('link', { name: 'Glemt passord?' })).toBeVisible();
        await page.getByRole('button', { name: 'Logg inn med passord', exact: true }).click();
        await expect(page.getByRole('alert').filter({ hasText: 'Skriv inn passordet.' })).toBeVisible();
        await expect(page.getByLabel('Passord', { exact: true })).toHaveAttribute('aria-invalid', 'true');
        await page.getByRole('button', { name: 'Bruk e-postkode i stedet' }).click();
        await expect(page.locator('[data-email-otp-send]')).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      }
    }

    expect(authAttempts).toEqual([]);
    expect(capRedeemAttempts).toEqual([]);
  });
});
