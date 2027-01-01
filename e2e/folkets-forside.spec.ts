import { test, expect } from '@playwright/test';

test.describe('Folkets forside', () => {
  test('desktop: seksjoner og snarveier', async ({ page }) => {
    const cspErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      if (/Content Security Policy|CSP|instr_csp/i.test(text)) {
        cspErrors.push(text);
      }
    });

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Aktuelt på Stortinget nå' })).toBeVisible();
    // Optional sections must contain real linked cards when rendered; neither blank
    // sections nor placeholder states are useful on the frontpage.
    for (const [heading, route] of [
      ['frontpage-voteringer', '/dashboard/sak/'],
      ['frontpage-opinions', '/dashboard/folkets-meninger/'],
      ['frontpage-polls', '/dashboard/avstemninger/'],
      ['frontpage-hearings', '/dashboard/horinger/'],
      ['frontpage-analyses', '/blogg/'],
    ]) {
      const section = page.locator(`section[aria-labelledby="${heading}"]`);
      if (await section.count()) {
        await expect(section.locator(`a[href^="${route}"]`).first()).toBeVisible();
      }
    }
    await expect(page.getByText(/Ingen nylige voteringer i perioden|Ingen meninger å vise ennå|Ingen åpne avstemninger akkurat nå|Ingen flere saker å vise her ennå/)).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Utforsk' })).toBeVisible();

    await expect(page.getByRole('link', { name: /Saker/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Politikere/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Sammenlign partier/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Valgomat/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Blogg og analyser/i })).toBeVisible();

    await page.getByRole('link', { name: 'Utforsk avstemninger' }).click();
    await expect(page).toHaveURL(/\/dashboard\/avstemninger/);

    await page.goto('/');
    await page.getByRole('link', { name: 'Delta i diskusjonen' }).click();
    await expect(page).toHaveURL(/\/dashboard\/folkets-meninger/);

    await page.waitForTimeout(800);
    expect(cspErrors).toEqual([]);
  });

  test('mobil: hovedseksjoner uten horisontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Aktuelt på Stortinget nå' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Utforsk' })).toBeVisible();

    const overflow = await page.evaluate(() => {
      const doc = document.documentElement;
      return doc.scrollWidth > doc.clientWidth + 2;
    });
    expect(overflow).toBe(false);
  });
});