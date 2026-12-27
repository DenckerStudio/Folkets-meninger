import { expect, test } from '@playwright/test';
import { tryE2eCookieLogin } from './fixtures/e2e-cookie-login';

/**
 * Verifiserer pause av Stemme+, av AI-chat og at støttemål ikke knekker forsiden.
 * Forutsetter standard produktflagg (chat av, Stemme+ pauset) i CI/dev.
 */

test.describe('Stemme+ pause og AI-chat av', () => {
  test('forsiden laster uten Stemme+-lenke i bunntekst', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Stemme+' })).toHaveCount(0);
  });

  test('dashboard uten chat-orb', async ({ page }) => {
    await page.goto('/dashboard/saker');
    await expect(page.locator('[data-chat-orb]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Åpne Stemme+' })).toHaveCount(0);
  });

  test('POST /api/chat returnerer 503 når AI-chat er av', async ({ request }) => {
    const res = await request.post('/api/chat', {
      data: { messages: [] },
    });
    expect(res.status()).toBe(503);
    const json = (await res.json()) as { chat_disabled?: boolean };
    expect(json.chat_disabled).toBe(true);
  });

  test('POST /api/stemme-plus/checkout blokkeres når Stemme+ er pauset', async ({ request }) => {
    const res = await request.post('/api/stemme-plus/checkout', {
      data: { amountNok: 99 },
    });
    expect([401, 503]).toContain(res.status());
    if (res.status() === 503) {
      const json = (await res.json()) as { stemme_plus_paused?: boolean };
      expect(json.stemme_plus_paused).toBe(true);
    }
  });

  test('innlogget bruker får 503 på checkout når Stemme+ er pauset', async ({ page }) => {
    const loggedIn = await tryE2eCookieLogin(page);
    test.skip(!loggedIn, 'E2E-innlogging ikke konfigurert');
    const res = await page.request.post('/api/stemme-plus/checkout', {
      data: { amountNok: 99 },
    });
    expect(res.status()).toBe(503);
    const json = (await res.json()) as { stemme_plus_paused?: boolean };
    expect(json.stemme_plus_paused).toBe(true);
  });

  test('direktelenker til stemme-plus og nøkler lander på nøytral innstillingsside', async ({
    page,
  }) => {
    await page.goto('/dashboard/min-side/stemme-plus');
    await expect(page).toHaveURL(/innstillinger\?del=personvern/);
    await page.goto('/dashboard/min-side/nokler');
    await expect(page).toHaveURL(/innstillinger\?del=personvern/);

    const loggedIn = await tryE2eCookieLogin(page);
    test.skip(!loggedIn, 'E2E-innlogging ikke konfigurert');
    await page.goto('/dashboard/min-side/innstillinger?del=stemme-plus');
    await expect(page).toHaveURL(/innstillinger\?del=personvern/);
    await expect(page.locator('[data-stemme-plus-settings]')).toHaveCount(0);
  });

  test('/stott er ikke tilgjengelig når donasjoner er av', async ({ page }) => {
    const res = await page.goto('/stott');
    expect(res?.status()).toBe(404);
  });

  test('mobil: forsiden uten chat-orb på smal skjerm', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.locator('[data-chat-orb]')).toHaveCount(0);
  });
});