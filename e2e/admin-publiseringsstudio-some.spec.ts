import { expect, test } from '@playwright/test';

const E2E_PATH = '/e2e/publiseringsstudio-some';
const DRAFT_ID = '11111111-1111-4111-8111-111111111111';

test.describe('Publiseringsstudio SoMe lagring og Postiz', () => {
  test('lagrer utkast og sender som Postiz-utkast (type draft)', async ({ page }) => {
    test.skip(
      process.env.FM_PUBLISHING_STUDIO_E2E_SOME !== '1',
      'Krever FM_PUBLISHING_STUDIO_E2E_SOME=1 (CI fm-admin-steget).',
    );

    await page.route(`**/api/admin/publishing-studio/some-drafts/${DRAFT_ID}`, async (route) => {
      if (route.request().method() !== 'PATCH') {
        await route.continue();
        return;
      }
      const body = route.request().postDataJSON() as {
        body_text?: string;
        thread_parts?: Array<{ partIndex: number; bodyText: string }>;
      };
      const threadParts =
        body.thread_parts?.map((p) => ({
          partIndex: p.partIndex,
          bodyText: p.bodyText,
        })) ?? [];
      const bodyText =
        threadParts[0]?.bodyText ?? body.body_text ?? 'E2E-test: Stortingssak med full setning.';
      const draftBase = {
        id: DRAFT_ID,
        channel: 'x',
        workflowStatus: 'godkjent',
        bodyText,
        linkUrl: 'https://www.folkets-meninger.no/saker/e2e-demo',
        hashtags: ['#folketsmeninger'],
        relatedKind: 'sak',
        relatedId: 'e2e-demo',
        relatedTitle: 'E2E demo-sak',
        scheduledAt: null,
        postizDraftRef: null,
        generationFingerprint: 'sak:e2e-demo:vote:2026-12-27',
        autoSourceKind: 'stortinget_activity',
        internalFactReceipt: { sources: [] },
        caseKey: 'sak:e2e-demo',
        threadParts:
          threadParts.length > 0 ? threadParts : [{ partIndex: 0, bodyText }],
        qualityGate: { ok: true, reasons: [] },
        updatedAt: '2026-12-27T12:05:00.000Z',
        createdAt: '2026-12-27T12:00:00.000Z',
      };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ draft: draftBase }),
      });
    });

    let postizType: string | null = null;
    await page.route(
      `**/api/admin/publishing-studio/some-drafts/${DRAFT_ID}/postiz`,
      async (route) => {
        const body = route.request().postDataJSON() as { mode?: string };
        expect(body.mode).toBe('draft');
        postizType = body.mode ?? null;
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            message: 'Utkast sendt til Postiz — ingenting er publisert eller planlagt automatisk.',
            draft: {
              id: DRAFT_ID,
              channel: 'x',
              workflowStatus: 'draft',
              bodyText: 'E2E etter lagring.',
              linkUrl: 'https://www.folkets-meninger.no/saker/e2e-demo',
              hashtags: ['#folketsmeninger'],
              relatedKind: 'sak',
              relatedId: 'e2e-demo',
              relatedTitle: 'E2E demo-sak',
              scheduledAt: null,
              postizDraftRef: 'postiz-e2e-1',
              generationFingerprint: 'sak:e2e-demo:vote:2026-12-27',
              autoSourceKind: 'stortinget_activity',
              internalFactReceipt: { sources: [] },
              caseKey: 'sak:e2e-demo',
              threadParts: [{ partIndex: 0, bodyText: 'E2E etter lagring.' }],
              qualityGate: { ok: true, reasons: [] },
              updatedAt: '2026-12-27T12:06:00.000Z',
              createdAt: '2026-12-27T12:00:00.000Z',
            },
          }),
        });
      },
    );

    await page.goto(E2E_PATH);
    await expect(page.getByTestId('publiseringsstudio-some-e2e')).toBeVisible();

    const bodyField = page.getByLabel('Del 1');
    await bodyField.fill('E2E etter lagring.');

    const desktopEditor = page.locator('.lg\\:block').getByTestId('some-draft-editor-panel');
    await desktopEditor.getByRole('button', { name: 'Lagre utkast' }).click();
    await expect(page.getByTestId('publiseringsstudio-action-status').first()).toContainText(
      'SoMe-utkast lagret.',
    );

    await desktopEditor.getByTestId('some-draft-editor-overflow').click();
    await page.getByRole('menuitem', { name: 'Send som utkast til Postiz' }).click();
    await expect(page.getByTestId('publiseringsstudio-action-status').first()).toContainText(
      'Utkast sendt til Postiz',
    );
    expect(postizType).toBe('draft');
  });

  test('viser tydelig feil når lagring avvises av API', async ({ page }) => {
    test.skip(
      process.env.FM_PUBLISHING_STUDIO_E2E_SOME !== '1',
      'Krever FM_PUBLISHING_STUDIO_E2E_SOME=1.',
    );

    await page.route(`**/api/admin/publishing-studio/some-drafts/${DRAFT_ID}`, async (route) => {
      if (route.request().method() !== 'PATCH') {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Lenken må være en fullstendig http- eller https-adresse.',
        }),
      });
    });

    await page.goto(E2E_PATH);
    await page.getByLabel('Lenke til sak eller artikkel').fill('ikke-gyldig-url');
    await page.locator('.lg\\:block').getByTestId('some-draft-editor-panel').getByRole('button', { name: 'Lagre utkast' }).click();
    await expect(page.getByTestId('publiseringsstudio-action-status').first()).toContainText(
      'Lenken er ikke en gyldig URL',
    );
  });
});
test.describe('Publiseringsstudio presise utkastlenker', () => {
  const secondId = '22222222-2222-4222-8222-222222222222';
  const olderId = '33333333-3333-4333-8333-333333333333';
  const archivedId = '44444444-4444-4444-8444-444444444444';
  const absentId = '55555555-5555-4555-8555-555555555555';
  let mutations: string[] = [];
  test.beforeEach(async ({ page }) => {
    mutations = [];
    test.skip(process.env.FM_PUBLISHING_STUDIO_E2E_SOME !== '1', 'Opt-in synthetic fixture');
    // These tests only navigate and read. Block every write to the existing studio APIs.
    await page.route('**/api/admin/publishing-studio/**', route => {
      if (route.request().method() !== 'GET') {
        mutations.push(route.request().method());
        return route.abort();
      }
      return route.fulfill({ json: { drafts: [], suggestions: [], jobs: [], picks: [] } });
    });
  });
  test.afterEach(() => { expect(mutations).toEqual([]); });

  test('SoMe link selects exact second or older draft on desktop; normal entry remains first', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(E2E_PATH);
    await expect(page.getByLabel('Del 1')).toHaveValue('E2E-test: Stortingssak med full setning.');
    await page.goto(E2E_PATH+'?fane=some&utkast='+secondId);
    await expect(page.getByLabel('Del 1')).toHaveValue('Andre utkast: korrekt valgt sosialtekst.');
    await page.goto(E2E_PATH+'?fane=some&utkast='+olderId);
    await expect(page.getByLabel('Del 1')).toHaveValue('Eldre utkast: funnet utenfor listen.');
    await page.goBack();
    await expect(page.getByLabel('Del 1')).toHaveValue('Andre utkast: korrekt valgt sosialtekst.');
    await page.reload();
    await expect(page.getByLabel('Del 1')).toHaveValue('Andre utkast: korrekt valgt sosialtekst.');
  });

  test('mobile deep link opens exact editor with accessible name', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_PATH+'?fane=some&utkast='+secondId);
    const sheet = page.getByRole('dialog', { name:'Rediger SoMe-utkast' });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByLabel('Del 1')).toHaveValue('Andre utkast: korrekt valgt sosialtekst.');
  });

  test('newsletter exact second and older links open correct subject, not first row', async ({ page }) => {
    await page.goto(E2E_PATH+'?fane=nyhetsbrev&utkast='+secondId);
    await expect(page.getByLabel('Emnelinje')).toHaveValue('Andre nyhetsbrev');
    await page.goto(E2E_PATH+'?fane=nyhetsbrev&utkast='+olderId);
    await expect(page.getByLabel('Emnelinje')).toHaveValue('Eldre nyhetsbrev utenfor listen');
    await page.goto(E2E_PATH+'?fane=nyhetsbrev');
    await expect(page.getByLabel('Emnelinje')).toHaveValue('Første nyhetsbrev');
  });

  test('missing, archived, invalid and ambiguous links select no alternative draft', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    for (const tab of ['some','nyhetsbrev']) {
      for (const target of [absentId, archivedId, 'bad-id', secondId+'&utkast='+olderId]) {
        await page.goto(E2E_PATH+'?fane='+tab+'&utkast='+target);
        await expect(page.getByText('Ingen andre utkast er valgt.', { exact:false })).toBeVisible();
        await expect(page.getByLabel(tab === 'some' ? 'Del 1' : 'Emnelinje')).toHaveCount(0);
      }
    }
    // The only path from the invalid entry to another draft is deliberate selection.
    await page.getByRole('button', { name: /Første nyhetsbrev/ }).click();
    await expect(page.getByLabel('Emnelinje')).toHaveValue('Første nyhetsbrev');
    await expect(page.getByText('Ingen andre utkast er valgt.', { exact:false })).toHaveCount(0);
  });
});
