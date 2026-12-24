import { test, expect } from '@playwright/test';

test.describe('Folkets Meninger smoke', () => {
  test('landing page loads', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: /Aktuelt på Stortinget nå|Folkets Meninger|Slik fungerer det/i }).first(),
    ).toBeVisible();
  });

  test('main routes send enforcing Content-Security-Policy without unsafe-eval', async ({ request }) => {
    const res = await request.get('/');
    expect(res.ok()).toBeTruthy();
    const headers = res.headers();
    const csp = headers['content-security-policy'];
    expect(csp).toBeTruthy();
    expect(csp).not.toMatch(/'unsafe-eval'/);
    expect(csp).toMatch(/'wasm-unsafe-eval'/);
    expect(csp).toMatch(/frame-ancestors 'self'/);
    expect(headers['content-security-policy-report-only']).toBeUndefined();
  });

  test('embed path includes full CSP and open frame-ancestors', async ({ request }) => {
    const res = await request.get('/embed/00000000-0000-4000-8000-000000000000');
    const csp = res.headers()['content-security-policy'];
    expect(csp).toBeTruthy();
    expect(csp).toMatch(/default-src 'self'/);
    expect(csp).toMatch(/frame-ancestors \*/);
    expect(csp).not.toMatch(/'unsafe-eval'/);
  });

  test('landing renders without CSP console violations', async ({ page }) => {
    const cspErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() !== 'error') {
        return;
      }
      const text = msg.text();
      if (/Content Security Policy|CSP|instr_csp/i.test(text)) {
        cspErrors.push(text);
      }
    });

    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: /Aktuelt på Stortinget nå|Folkets Meninger|Slik fungerer det/i }).first(),
    ).toBeVisible();
    await page.waitForTimeout(1_500);
    expect(cspErrors).toEqual([]);
  });

  test('forsiden nevner ikke BankID eller MinID', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Aktuelt på Stortinget nå' })).toBeVisible();
    await expect(page.getByText(/BankID|MinID/i)).toHaveCount(0);
  });

  test('om-oss page loads with about content', async ({ page }) => {
    const res = await page.goto('/om-oss');
    expect(res?.status()).toBeLessThan(500);
    await expect(page.getByRole('heading', { name: 'Om Folkets Meninger', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Hvem står bak' })).toBeVisible();
    await expect(page.getByText(/Mathias Dencker/i)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Modeller og sammendrag' })).toBeVisible();
  });

  test('faq page loads', async ({ page }) => {
    const res = await page.goto('/faq');
    expect(res?.status()).toBeLessThan(500);
    await expect(page.getByRole('heading', { name: 'Spørsmål vi ofte får', level: 1 })).toBeVisible();
    await expect(page.getByText(/Hvem står bak Folkets Meninger/i)).toBeVisible();
  });

  test('public sak route responds', async ({ page }) => {
    const res = await page.goto('/dashboard/sak/200329');
    expect(res?.status()).toBeLessThan(500);
  });

  test('legacy forum path redirects toward folkets meninger or login', async ({ page }) => {
    await page.goto('/dashboard/forum');
    await expect(page).toHaveURL(/auth\/login|dashboard\/folkets-meninger/);
  });

  test('folkets meninger list is public', async ({ page }) => {
    const res = await page.goto('/dashboard/folkets-meninger');
    expect(res?.status()).toBeLessThan(500);
    await expect(page.getByRole('heading', { name: 'Folkets meninger' })).toBeVisible();
  });

  test('composer starts collapsed and expands without the animated stance bar', async ({ page }) => {
    await page.goto('/dashboard/folkets-meninger');
    await expect(page.getByRole('heading', { name: 'Folkets meninger' })).toBeVisible();
    const composer = page.locator('[data-composer]');
    await expect(composer).toHaveAttribute('data-expanded', 'false');
    await expect(page.locator('[data-stance-modal]')).toHaveCount(0);
    await expect(page.getByText('Borgerinitiativ')).toHaveCount(0);
    await composer.locator('[data-composer-cta="open"]').click();
    await expect(composer).toHaveAttribute('data-expanded', 'true');
    await expect(page.getByText(/Tittel: 5[-–]200 tegn/)).toBeVisible();
    await expect(page.getByText(/Hvert kulepunkt: 12[-–]180 tegn/)).toBeVisible();
    await expect(page.getByLabel('Begrunnelse')).toBeVisible();
    await expect(page.getByText('Velg en sak først, så kan du si For eller Imot.')).toBeVisible();
    await expect(composer.locator('[data-create-stance]')).toHaveCount(0);
    await expect(page.locator('[data-stance-modal]')).toHaveCount(0);
  });

  test('reply stance bar keeps Blank in the white stripe', async ({ page }) => {
    await page.goto('/dashboard/folkets-meninger');
    const replyLink = page.getByRole('link', { name: 'Si For, Blank eller Imot' }).first();
    if ((await replyLink.count()) === 0) {
      test.skip(true, 'No published opinions to reply to');
      return;
    }
    await replyLink.click();
    const modal = page.locator('[data-stance-modal]');
    await expect(modal).toHaveAttribute('data-allow-blank', 'true');
    await expect(modal.locator('[data-stance-choice="blank"]')).toHaveText('Blank');
    const imotBox = await modal.locator('[data-stance-choice="imot"]').boundingBox();
    const blankBox = await modal.locator('[data-stance-choice="blank"]').boundingBox();
    const forBox = await modal.locator('[data-stance-choice="for"]').boundingBox();
    expect(imotBox!.x).toBeLessThan(blankBox!.x);
    expect(blankBox!.x).toBeLessThan(forBox!.x);

    await modal.locator('[data-stance-choice="blank"]').click();
    await expect(modal).toHaveAttribute('data-phase', 'filling');
    await expect(modal).toHaveAttribute('data-phase', 'expanded', { timeout: 2000 });
    await expect(page.getByRole('heading', { name: 'Blank stemme' })).toBeVisible();
    await expect(page.getByText(/Ingen begrunnelse kreves/i)).toBeVisible();
    await expect(modal.locator('textarea')).toHaveCount(0);
  });

  test('sak suggestions appear from the opinion title', async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto('/dashboard/folkets-meninger');
    await expect(page.getByRole('heading', { name: 'Folkets meninger' })).toBeVisible();
    await page.getByRole('button', { name: 'Del din mening' }).click();
    await page.getByPlaceholder('Tittel på meningen').fill('Kollektivtilbud i distriktene');
    await expect(page.getByText('Forslag ut fra tittelen')).toBeVisible({ timeout: 15000 });
    const firstOption = page.locator('[data-sak-option]').first();
    const empty = page.getByText(/Ingen treff på tittelen/);
    await expect(firstOption.or(empty)).toBeVisible({ timeout: 90000 });
    if ((await firstOption.count()) > 0) {
      await page.locator('[data-sak-preview]').first().click();
      await expect(page.locator('[data-sak-preview-frame]')).toBeVisible();
    }
  });

  test('complete-profile page explains public identity', async ({ page }) => {
    await page.goto('/auth/complete-profile');
    await expect(page.getByText(/Offentlige innspill|fornavn og etternavn/i)).toBeVisible();
  });

  test('horinger list page loads', async ({ page }) => {
    const res = await page.goto('/dashboard/horinger');
    expect(res?.status()).toBeLessThan(500);
  });

  test('public avstemninger page loads', async ({ page }) => {
    const res = await page.goto('/dashboard/avstemninger');
    expect(res?.status()).toBeLessThan(500);
    await expect(page.getByRole('heading', { name: 'Avstemninger', exact: true })).toBeVisible();
  });

  test('legacy initiativ URLs redirect to saker', async ({ page }) => {
    await page.goto('/dashboard/initiativ');
    await expect(page).toHaveURL(/dashboard\/saker/);
  });

  test('appens fremtid requires login and is not a Fider placeholder', async ({ page }) => {
    await page.goto('/dashboard/appens-fremtid');
    await expect(page).toHaveURL(/auth\/login/);
    await expect(page.getByText(/under oppsett/i)).toHaveCount(0);
  });

  test('legacy forslag URL still requires login', async ({ page }) => {
    await page.goto('/dashboard/forslag');
    await expect(page).toHaveURL(/auth\/login|appens-fremtid/);
    await expect(page.getByText(/under oppsett/i)).toHaveCount(0);
  });

  test('cron endpoint rejects missing secret', async ({ request }) => {
    const res = await request.get('/api/cron/sync-issues');
    expect(res.status()).toBe(503);
    const body = await res.json();
    expect(body.error).toMatch(/CRON_SECRET is not configured/);
  });
});
