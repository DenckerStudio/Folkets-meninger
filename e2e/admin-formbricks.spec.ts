import { expect, test } from '@playwright/test';

const E2E_PATH = '/e2e/formbricks';

test.describe('Formbricks admin-panel', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_FORMBRICKS_E2E !== '1',
      'Krever FM_FORMBRICKS_E2E=1 (CI fm-admin-steget).',
    );
  });

  test('desktop: liste, detaljer, status og utkast', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(E2E_PATH);
    await expect(page.getByRole('button', { name: 'Hva savner du på forsiden?' })).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole('button', { name: 'Hva savner du på forsiden?' }).click();
    await expect(page.getByText('Svar i perioden')).toBeVisible();
    await expect(page.getByText('Fordeling per spørsmål')).toBeVisible();

    await page.getByRole('button', { name: '7 dager' }).click();
    await expect(page.getByText('Svar i perioden')).toBeVisible();

    await page.getByRole('button', { name: 'Oppsummer temaer' }).click();
    await expect(page.getByText('Bloggutkast').first()).toBeVisible({ timeout: 15_000 });

    await page.getByRole('button', { name: 'Tilbake til liste' }).click();
    await expect(page.getByRole('button', { name: 'Nytt utkast' })).toBeVisible();
  });

  test('mobil: opprette undersøkelsesutkast (mock)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_PATH);
    await page.getByRole('button', { name: 'Nytt utkast' }).click();
    await page.getByLabel('Navn').fill('E2E testundersøkelse');
    await page.getByRole('button', { name: 'Opprett utkast i Formbricks' }).click();
    await expect(page.getByRole('button', { name: 'Nytt utkast' })).toBeVisible();
  });

  test('utkastkø: lagre og godkjenn avstemningsforslag', async ({ page, request }) => {
    const base = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3002';
    await request.post(`${base}/api/e2e/formbricks/reset`);
    const saveRes = await request.post(`${base}/api/e2e/formbricks/drafts/poll-suggestion`, {
      data: {
        surveyId: 'e2e-survey-open',
        surveyName: 'Hva savner du på forsiden?',
        suggestedQuestion: 'Skal Folkets Meninger ta opp klima og partistemmer?',
        responseSampleCount: 4,
        theme: {
          title: 'Klima og partistemmer',
          summary: 'Flere svarer at det er vanskelig å forstå hvordan partiene stemmer om klima.',
          exampleQuotes: [],
        },
      },
    });
    expect(saveRes.ok()).toBeTruthy();
    await expect
      .poll(async () => {
        const queueRes = await request.get(`${base}/api/e2e/formbricks/queue?type=avstemningsutkast`);
        const queueJson = (await queueRes.json()) as { items?: unknown[] };
        return queueJson.items?.length ?? 0;
      })
      .toBeGreaterThan(0);

    const editedQuestion = 'Skal vi vise redigert spørsmål på seddelen?';

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/e2e/formbricks/godkjenning');
    await expect(page.getByRole('heading', { name: 'Formbricks utkastkø (E2E)' })).toBeVisible();
    const queueItem = page.getByRole('button', { name: 'Klima og partistemmer' });
    await expect(queueItem).toBeVisible({ timeout: 10_000 });
    await queueItem.click();
    await page.getByLabel('Avstemningsspørsmål').fill(editedQuestion);
    await page.getByRole('button', { name: 'Lagre endringer' }).click();
    await expect(page.getByText('fortsatt upublisert')).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Godkjenn som utkast' }).click();
    await expect(page.getByText('Godkjent som utkast.')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: editedQuestion })).toBeVisible({
      timeout: 10_000,
    });
  });

  test('mobil: endre status med bekreftelse', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_PATH);
    await page.getByRole('button', { name: 'Hva savner du på forsiden?' }).click();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Pause' }).click();
    await expect(page.getByText('Status:')).toBeVisible();
  });
});