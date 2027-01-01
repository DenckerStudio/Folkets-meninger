import { test, expect, type Page } from '@playwright/test';

const path = '/sak-card-e2e';
async function prepare(page: Page) {
  await page.route('**/dashboard/sak/synthetic-case**', route => route.abort());
  await page.goto(path);
  const fixture = page.getByTestId('sak-card-fixture');
  await expect(fixture).toBeVisible();
  const link = fixture.getByRole('link');
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAttribute('href', '/dashboard/sak/synthetic-case');
  await expect(link.locator('button, input, select, textarea, summary, a, [role="button"], [tabindex]')).toHaveCount(0);
  const help = fixture.getByRole('button', { name: /Hva betyr/ });
  await expect(help).toHaveCount(1);
  return { fixture, help, link };
}

test('status help is independently focusable, hover opens and Escape dismisses', async ({ page }) => {
  const { fixture, help, link } = await prepare(page);
  await help.hover();
  await expect(help).toHaveAttribute('aria-describedby', /.+/);
  await expect(fixture.getByRole('tooltip')).toBeVisible();
  await page.getByRole('button', { name: 'Utenfor kortet' }).hover();
  await expect(help).not.toHaveAttribute('aria-describedby');
  await help.focus();
  await expect(help).toBeFocused();
  await expect(help).toHaveAttribute('aria-describedby', /.+/);
  await help.press('Escape');
  await expect(help).toBeFocused();
  await expect(help).not.toHaveAttribute('aria-describedby');
  await help.press('Enter');
  await expect(help).toHaveAttribute('aria-describedby', /.+/);
  await help.press('Tab');
  await expect(link).toBeFocused();
  await expect(help).not.toHaveAttribute('aria-describedby');
  await expect(page).toHaveURL(/\/sak-card-e2e$/);
});

test.describe('touch status help', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test('first tap opens explanation, second closes, and neither navigates', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { fixture, help } = await prepare(page);
    const rect = await help.boundingBox();
    expect(rect?.width).toBeGreaterThanOrEqual(44);
    expect(rect?.height).toBeGreaterThanOrEqual(44);
    await help.tap();
    await expect(help).toHaveAttribute('aria-describedby', /.+/);
    await expect(fixture.getByRole('tooltip')).toBeVisible();
    await expect(page).toHaveURL(/\/sak-card-e2e$/);
    const tooltipRect = await fixture.getByRole('tooltip').boundingBox();
    expect(tooltipRect?.x).toBeGreaterThanOrEqual(0);
    expect((tooltipRect?.x ?? 0) + (tooltipRect?.width ?? 0)).toBeLessThanOrEqual(390);
    await help.tap();
    await expect(help).not.toHaveAttribute('aria-describedby');
    await expect(page).toHaveURL(/\/sak-card-e2e$/);
  });
});
