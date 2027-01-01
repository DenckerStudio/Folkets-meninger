import { expect, test } from '@playwright/test';

test('diskusjon holder leseren i samme politiske sak', async ({ page }) => {
  test.setTimeout(120_000);
  const sak = '200310';
  const response = await page.goto(`/dashboard/sak/${sak}?fane=diskusjon`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  test.skip(response?.status() === 404, `Sak ${sak} utilgjengelig`);

  const discussion = page.locator('[data-sak-meninger]');
  await expect(discussion.getByRole('heading', { name: 'Folkets meninger om saken' })).toBeVisible({
    timeout: 60_000,
  });
  await expect(discussion.getByText('Et innspill på Folkets Meninger er ikke sendt til Stortinget automatisk.', { exact: false })).toBeVisible();
  const compose = discussion.getByRole('link', { name: 'Del din mening' });
  await expect(compose).toHaveAttribute('href', `/dashboard/folkets-meninger?sak=${sak}&compose=1`);
  await compose.click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/folkets-meninger\\?sak=${sak}&compose=1`));
  const back = page.getByRole('link', { name: 'Tilbake til saken' });
  await expect(back).toHaveAttribute('href', `/dashboard/sak/${sak}`);
  // Read-only test: never submit an opinion, vote or real hearing input.
});
