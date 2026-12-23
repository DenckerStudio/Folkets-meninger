import { test, expect } from '@playwright/test';
import { buildSilentWav } from './fixtures/silent-wav';

test.describe('Lytt-spiller', () => {
  test('fremdriftslinjen beveger seg under avspilling', async ({ page, request, baseURL }) => {
    test.setTimeout(90_000);
    const head = await request.head(`${baseURL}/api/tts?kind=sak&id=200329`);
    test.skip(head.status() === 503, 'PIPER_TTS_URL må være satt på server for Lytt-spilleren');

    const wav = buildSilentWav(4);

    await page.route(/\/api\/tts\?/, async (route) => {
      if (route.request().method() === 'HEAD') {
        await route.continue();
        return;
      }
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
    await section.getByRole('button', { name: 'Spill av' }).click();
    await expect(section.getByRole('button', { name: 'Pause' })).toBeVisible();

    await expect.poll(
      async () => Number(await slider.inputValue()),
      { timeout: 8_000, message: 'Fremdrift skulle øke under avspilling' },
    ).toBeGreaterThan(0.04);
  });
});