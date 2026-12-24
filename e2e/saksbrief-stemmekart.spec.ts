import { test, expect } from '@playwright/test';

const SAK_WITH_VOTES = '200192';

function attachConsoleGuards(page: import('@playwright/test').Page) {
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(err.message);
  });
  return consoleErrors;
}

function assertNoCspViolations(consoleErrors: string[]) {
  const cspViolations = consoleErrors.filter((line) => {
    if (!/content security policy|refused to/i.test(line)) return false;
    if (/favicon|analytics|rybbit/i.test(line)) return false;
    if (/unsafe-eval/i.test(line)) return false;
    return true;
  });
  expect(cspViolations).toEqual([]);
}

async function expectSaksbriefStemmekart(page: import('@playwright/test').Page) {
  const res = await page.goto(`/dashboard/sak/${SAK_WITH_VOTES}`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  test.skip(
    res?.status() === 404,
    `Sak ${SAK_WITH_VOTES} ikke tilgjengelig (HTTP ${res?.status() ?? 'ukjent'}).`,
  );

  await expect(page.getByRole('navigation', { name: /Hopp til deler av saksbriefen/i })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByRole('heading', { name: 'Stemmekart' })).toBeVisible({ timeout: 120_000 });

  const stemmekart = page.locator('#saksbrief-stemmekart');
  await expect(stemmekart).toBeVisible();
  await page.getByRole('link', { name: 'Stemmekart' }).click();
  await stemmekart.scrollIntoViewIfNeeded();
}

test.describe('Saksbrief og stemmekart', () => {
  test('desktop — saksbrief og stemmekart uten CSP-feil', async ({ page }) => {
    test.setTimeout(240_000);
    const consoleErrors = attachConsoleGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await expectSaksbriefStemmekart(page);
    assertNoCspViolations(consoleErrors);
  });

  test('mobil — saksbrief og stemmekart uten CSP-feil', async ({ page }) => {
    test.setTimeout(240_000);
    const consoleErrors = attachConsoleGuards(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await expectSaksbriefStemmekart(page);
    assertNoCspViolations(consoleErrors);
  });
});