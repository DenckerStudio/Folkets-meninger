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