import { test, expect } from '@playwright/test';

async function openRssModalFromBlog(page: import('@playwright/test').Page) {
  await page.goto('/blogg', { waitUntil: 'load', timeout: 90_000 });
  const trigger = page.getByRole('button', { name: 'Følg via RSS' }).first();
  await trigger.waitFor({ state: 'visible', timeout: 60_000 });
  await trigger.click();
  await expect(page.getByRole('dialog', { name: 'Følg via RSS' })).toBeVisible({
    timeout: 15_000,
  });
}

test.describe('Følg via RSS', () => {
  test.setTimeout(120_000);

  test('modal på blogg og saker — desktop og mobil', async ({ page }) => {
    await openRssModalFromBlog(page);
    const feedInput = page.getByLabel('Feed-adresse');
    await expect(feedInput).toHaveValue(/https:\/\/www\.folkets-meninger\.no\/blogg\/rss\.xml/);
    await expect(
      page.getByRole('link', { name: 'Feedly' }),
    ).toHaveAttribute(
      'href',
      /feedly\.com\/i\/subscription\/feed\/https%3A%2F%2Fwww\.folkets-meninger\.no%2Fblogg%2Frss\.xml/,
    );

    await page.getByRole('tab', { name: 'Stortingssaker' }).click();
    await expect(feedInput).toHaveValue(/\/saker\/rss\.xml$/);
    await expect(
      page.getByRole('link', { name: 'Inoreader' }),
    ).toHaveAttribute('href', /inoreader\.com\/\?add_feed=/);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('dialog', { name: 'Følg via RSS' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Følg via RSS' })).toHaveCount(0);
  });

  test('saker-siden åpner modal med stortingssaker som standard', async ({ page }) => {
    await page.goto('/dashboard/saker', { waitUntil: 'load', timeout: 90_000 });
    const trigger = page.getByRole('button', { name: 'RSS' });
    await trigger.waitFor({ state: 'visible', timeout: 60_000 });
    await trigger.click();
    await expect(page.getByRole('dialog', { name: 'Følg via RSS' })).toBeVisible();
    await expect(page.getByLabel('Feed-adresse')).toHaveValue(/\/saker\/rss\.xml$/);
    await expect(page.getByRole('tab', { name: 'Stortingssaker' })).toHaveAttribute('aria-selected', 'true');
  });

  test('RSS-endepunkter returnerer gyldig XML', async ({ request }) => {
    for (const feedPath of ['/blogg/rss.xml', '/saker/rss.xml', '/rss.xml']) {
      const response = await request.get(feedPath, { maxRedirects: 0 });
      const finalResponse =
        response.status() === 308 ? await request.get(feedPath, { maxRedirects: 5 }) : response;
      const allowedStatus = feedPath.includes('blogg') ? [200, 503] : [200];
      expect(allowedStatus, feedPath).toContain(finalResponse.status());
      const body = await finalResponse.text();
      expect(body).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/);
      expect(body).toContain('<?xml-stylesheet type="text/xsl" href="/rss.xsl"?>');
      expect(body).toContain('<rss version="2.0"');
    }
  });
});