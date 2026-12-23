import { test, expect } from '@playwright/test';

const MOCK_PDF = Buffer.from('%PDF-1.4 mock folkets meninger\n');

async function mockPdfRoutes(page: import('@playwright/test').Page) {
  await page.route(/\/api\/tts/, async (route) => {
    if (route.request().method() === 'HEAD') {
      await route.fulfill({ status: 200, headers: { 'Content-Type': 'audio/wav' } });
      return;
    }
    await route.continue();
  });

  await page.route(/\/api\/pdf\//, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/pdf',
      body: MOCK_PDF,
      headers: {
        'Content-Disposition': 'attachment; filename="mock.pdf"',
      },
    });
  });
}

test.describe('PDF-eksport UI', () => {
  test('saksside har «Last ned PDF» som henter /api/pdf/sak', async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      if (text.includes('503 (Service Unavailable)')) return;
      errors.push(text);
    });

    await mockPdfRoutes(page);

    await page.goto('/dashboard/sak/200329', { waitUntil: 'domcontentloaded' });
    const sakButton = page.getByRole('button', { name: 'Last ned PDF' });
    await expect(sakButton).toBeVisible({ timeout: 45_000 });
    await sakButton.click();
    await expect(page.getByRole('button', { name: 'Laster ned …' })).toBeHidden({ timeout: 15_000 });

    expect(errors).toEqual([]);
  });

  test('bloggartikkel har «Last ned PDF»', async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      if (text.includes('503 (Service Unavailable)')) return;
      errors.push(text);
    });

    await mockPdfRoutes(page);

    await page.goto('/blogg', { waitUntil: 'domcontentloaded' });
    const articleLink = page
      .locator(
        'a[href^="/blogg/"]:not([href*=".xml"]):not([href*="/side/"]):not([href*="/tema/"])',
      )
      .first();
    if ((await articleLink.count()) === 0) {
      test.skip(true, 'Ingen bloggartikler i testmiljø');
      return;
    }
    await articleLink.click();
    const blogPdf = page.getByRole('button', { name: 'Last ned PDF' });
    await expect(blogPdf).toBeVisible({ timeout: 30_000 });
    await blogPdf.click();

    expect(errors).toEqual([]);
  });
});