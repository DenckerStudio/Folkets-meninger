import { expect, test } from '@playwright/test';

test('utkast og innlogging følger riktig sak, uten å endre andre utkast', async ({ page }) => {
  test.setTimeout(120_000);
  const scoped = '200310';
  const unrelated = '200023';
  const legacyKey = 'folkets-meninger:opinion-draft:signed-out';
  const legacy = {
    title: 'Testutkast om annen sak',
    issueId: unrelated,
    stance: 'for',
    body: 'En lokal, syntetisk testbegrunnelse.',
    points: [{ stance: 'for', text: 'Testargument' }, { stance: 'imot', text: '' }, { stance: 'for', text: '' }],
  };
  await page.addInitScript(({ key, value }) => {
    // Preserve local drafts across navigation, seed only once per test.
    if (!sessionStorage.getItem('fm-scope-e2e-seeded')) {
      localStorage.setItem(key, JSON.stringify(value));
      sessionStorage.setItem('fm-scope-e2e-seeded', '1');
    }
  }, { key: legacyKey, value: legacy });

  const url = `/dashboard/folkets-meninger?sak=${scoped}&compose=1`;
  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  test.skip(response?.status() === 404, 'Meningssiden utilgjengelig');
  const composer = page.locator('[data-composer][data-expanded="true"]');
  await expect(composer.locator('[data-composer-issue-scope]')).toHaveAttribute('data-composer-issue-scope', scoped, { timeout: 60_000 });
  await expect(composer.locator('#opinion-title')).toHaveValue('');
  const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), legacyKey);
  expect(stored).toEqual(legacy);

  await composer.locator('#opinion-title').fill('Lokalt testutkast');
  const scopeKey = `${legacyKey}:issue:${scoped}`;
  await expect.poll(async () => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null')?.title, scopeKey)).toBe('Lokalt testutkast');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(composer.locator('#opinion-title')).toHaveValue('Lokalt testutkast', { timeout: 60_000 });

  // Fresh browser context is signed out; draft is intentionally invalid for publishing.
  // A click may only navigate to sign-in. Assert no actual opinion write occurs.
  let opinionPosts = 0;
  await page.route('**/api/opinions', async route => {
    if (route.request().method() === 'POST') {
      opinionPosts += 1;
      await route.abort();
      return;
    }
    await route.continue();
  });
  await composer.getByRole('button', { name: 'Publiser mening' }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get('next')).toBe(url);
  expect(opinionPosts).toBe(0);
});
