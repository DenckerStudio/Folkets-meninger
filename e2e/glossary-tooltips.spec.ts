import { test, expect } from '@playwright/test';

test.describe('Politisk begrepsliste — verktøytips', () => {
  test('kun første forekomst, hover, Escape og mobil uten overflow', async ({ page }) => {
    await page.goto('/glossary-e2e');

    const marks = page.locator('[data-glossary-slug="e2e-begrep"]');
    await expect(marks).toHaveCount(1);

    const trigger = marks.first();
    await trigger.hover();
    const tooltip = page.getByRole('tooltip');
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText('E2eBegrepsord');
    await expect(tooltip).toContainText('Kort forklaring brukt i automatisert test');

    await page.keyboard.press('Escape');
    await expect(tooltip).toBeHidden();

    await page.setViewportSize({ width: 390, height: 844 });
    await trigger.click();
    await expect(tooltip).toBeVisible();
    await page.getByTestId('glossary-e2e-body').click({ position: { x: 4, y: 4 } });
    await expect(tooltip).toBeHidden();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
    expect(overflow).toBe(false);
  });
});