import { test, expect } from '@playwright/test';
import { buildSilentWav } from './fixtures/silent-wav';

test.describe('Lytt-spiller', () => {
  test('henter lyd ved klikk uten CSP-/konsollfeil', async ({ page }) => {
    test.setTimeout(90_000);
    const wav = buildSilentWav(4);
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      consoleErrors.push(err.message);
    });

    await page.route(/\/api\/tts\?/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'audio/wav',
        body: wav,
        headers: { 'Content-Length': String(wav.length) },
      });
    });

    await page.goto('/dashboard/sak/200329');
    const section = page.getByRole('region', { name: /Lytt til saken/i });
    await expect(section).toBeVisible({ timeout: 15_000 });

    const slider = section.getByRole('slider', { name: 'Fremdrift' });
    await section.getByRole('button', { name: /Lytt til saken/i }).click();
    await expect(section.getByRole('button', { name: 'Pause' })).toBeVisible({ timeout: 15_000 });

    await expect.poll(
      async () => Number(await slider.inputValue()),
      { timeout: 8_000, message: 'Fremdrift skulle øke under avspilling' },
    ).toBeGreaterThan(0.04);

    const cspViolations = consoleErrors.filter((line) =>
      /content security policy|refused to load media/i.test(line),
    );
    expect(cspViolations).toEqual([]);
  });

  test('stemmevalg Lars/Ingrid, localStorage og voice= i TTS-kall', async ({ page }) => {
    test.setTimeout(90_000);
    const wav = buildSilentWav(2);
    const ttsRequests: string[] = [];

    await page.route(/\/api\/tts\?/, async (route) => {
      ttsRequests.push(route.request().url());
      await route.fulfill({
        status: 200,
        contentType: 'audio/wav',
        body: wav,
      });
    });

    await page.goto('/dashboard/sak/200329');
    const section = page.getByRole('region', { name: /Lytt til saken/i });
    await expect(section).toBeVisible({ timeout: 15_000 });

    await expect(section.getByRole('button', { name: 'Lars', pressed: true })).toBeVisible();

    await section.getByRole('button', { name: /Lytt til saken/i }).click();
    await expect(section.getByRole('button', { name: 'Pause' })).toBeVisible({ timeout: 15_000 });

    await expect.poll(() => ttsRequests.length, { timeout: 10_000 }).toBeGreaterThan(0);
    expect(ttsRequests[0]).toContain('voice=lars');

    await section.getByRole('button', { name: 'Ingrid' }).click();
    await expect(section.getByRole('button', { name: 'Ingrid', pressed: true })).toBeVisible();

    await section.getByRole('button', { name: /Lytt til saken/i }).click();
    await expect.poll(() => ttsRequests.length, { timeout: 10_000 }).toBeGreaterThan(1);
    expect(ttsRequests.at(-1)).toContain('voice=ingrid');

    const stored = await page.evaluate(() => window.localStorage.getItem('fm_tts_voice'));
    expect(stored).toBe('ingrid');

    await page.reload();
    await expect(section.getByRole('button', { name: 'Ingrid', pressed: true })).toBeVisible({
      timeout: 15_000,
    });
  });

  test('kan prøve opplesning på nytt etter feil', async ({ page }) => {
    test.setTimeout(90_000);
    const wav = buildSilentWav(2);
    let callCount = 0;

    await page.route(/\/api\/tts\?/, async (route) => {
      callCount += 1;
      if (callCount === 1) {
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Opplesning er ikke tilgjengelig akkurat nå' }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'audio/wav',
        body: wav,
      });
    });

    await page.goto('/dashboard/sak/200329');
    const section = page.getByRole('region', { name: /Lytt til saken/i });
    await expect(section).toBeVisible({ timeout: 15_000 });

    const playButton = section.getByRole('button', { name: /Lytt til saken/i });
    await playButton.click();
    await expect(section.getByText(/ikke tilgjengelig/i)).toBeVisible({ timeout: 10_000 });
    await expect(playButton).toBeEnabled();

    await playButton.click();
    await expect(section.getByRole('button', { name: 'Pause' })).toBeVisible({ timeout: 15_000 });
    expect(callCount).toBeGreaterThanOrEqual(2);
  });

  test('bruker Ingrid-URL selv om Lars/Piper allerede er i cache (ingen voice=lars ved bytte)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const wav = buildSilentWav(2);
    const ttsRequests: string[] = [];

    await page.route(/\/api\/tts\?/, async (route) => {
      ttsRequests.push(route.request().url());
      await route.fulfill({
        status: 200,
        contentType: 'audio/wav',
        body: wav,
      });
    });

    await page.goto('/dashboard/sak/200329');
    const section = page.getByRole('region', { name: /Lytt til saken/i });
    await expect(section).toBeVisible({ timeout: 15_000 });

    await section.getByRole('button', { name: 'Ingrid' }).click();
    await section.getByRole('button', { name: /Lytt til saken/i }).click();
    await expect.poll(() => ttsRequests.length, { timeout: 10_000 }).toBeGreaterThan(0);
    expect(ttsRequests.at(-1)).toContain('voice=ingrid');
    expect(ttsRequests.at(-1)).not.toContain('voice=lars');
  });

  test('viser 1× som standard og ignorerer utdatert 0,9× i localStorage', async ({ page }) => {
    test.setTimeout(90_000);
    const wav = buildSilentWav(2);

    await page.addInitScript(() => {
      window.localStorage.setItem('fm_tts_playback_speed', '0.9');
    });

    await page.route(/\/api\/tts\?/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'audio/wav',
        body: wav,
      });
    });

    await page.goto('/dashboard/sak/200329');
    const section = page.getByRole('region', { name: /Lytt til saken/i });
    await expect(section).toBeVisible({ timeout: 15_000 });

    await section.getByRole('button', { name: /Lytt til saken/i }).click();
    await expect(section.getByRole('button', { name: 'Pause' })).toBeVisible({ timeout: 15_000 });

    await expect(section.getByRole('button', { name: '1×' })).toBeVisible();

    const stored = await page.evaluate(() => window.localStorage.getItem('fm_tts_playback_speed'));
    expect(stored).toBe('0.9');

    await section.getByRole('button', { name: '1×' }).click();
    await expect(section.getByRole('button', { name: '1,25×' })).toBeVisible();

    const storedAfterCycle = await page.evaluate(() =>
      window.localStorage.getItem('fm_tts_playback_speed'),
    );
    expect(storedAfterCycle).toBe('1.25');
  });
});