import { expect, test } from '@playwright/test';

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

  test('POST /api/stemme-plus/checkout returnerer 503 når Stemme+ er pauset', async ({ request }) => {
    const res = await request.post('/api/stemme-plus/checkout', {
      data: { amountNok: 99 },
    });
    expect(res.status()).toBe(503);
    const json = (await res.json()) as { stemme_plus_paused?: boolean };
    expect(json.stemme_plus_paused).toBe(true);
  });

  test('pause redirect-mål for min-side (e2e fixture)', async ({ request }) => {
    test.skip(process.env.FM_MIN_SIDE_PAUSE_E2E !== '1', 'Krever FM_MIN_SIDE_PAUSE_E2E=1');
    const res = await request.get('/api/e2e/min-side-pause-redirects');
    expect(res.status()).toBe(200);
    const json = (await res.json()) as {
      resolvedStemmePlusSection: string;
      legacyStemmePlusHref: string;
      legacyPathStemmePlus: string;
      legacyPathNokler: string;
    };
    expect(json.resolvedStemmePlusSection).toBe('personvern');
    for (const href of [
      json.legacyStemmePlusHref,
      json.legacyPathStemmePlus,
      json.legacyPathNokler,
    ]) {
      expect(href).toMatch(/del=personvern/);
    }
  });

  test('/stott er ikke tilgjengelig når donasjoner er av', async ({ page }) => {
    const res = await page.goto('/stott');
    expect(res?.status()).toBe(404);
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