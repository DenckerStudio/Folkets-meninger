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
});