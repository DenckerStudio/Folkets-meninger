import { expect, test } from '@playwright/test';

const E2E_PATH = '/e2e/publiseringsstudio-publish-modal';

test.describe('Publiseringsstudio publiseringsmodal', () => {
  test('planlegger og avbryter via modal', async ({ page }) => {
    test.skip(
      process.env.FM_PUBLISHING_STUDIO_E2E_PUBLISH !== '1',
      'Krever FM_PUBLISHING_STUDIO_E2E_PUBLISH=1.',
    );

    await page.route('**/api/admin/publishing-studio/case-suggestions', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          suggestions: [
            {
              caseKey: 'sak:200431',
              relatedTitle: 'Fossilreklame',
              relatedKind: 'sak',
              relatedId: '200431',
              draftsByChannel: {
                bluesky: {
                  id: '11111111-1111-4111-8111-111111111111',
                  channel: 'bluesky',
                  workflowStatus: 'til_godkjenning',
                  bodyText: 'MDG foreslår forbud mot fossilreklame. Komiteen tilrår nei. Behandling 7. januar 2027.',
                  linkUrl: 'https://lenke.folkets-meninger.no/abc',
                  hashtags: ['#FolketsMeninger'],
                  relatedKind: 'sak',
                  relatedId: '200431',
                  relatedTitle: 'Fossilreklame',
                  scheduledAt: null,
                  postizDraftRef: null,
                  generationFingerprint: 'sak:200431:soon:2027-01-07:bluesky',
                  autoSourceKind: 'stortinget_activity',
                  internalFactReceipt: {},
                  caseKey: 'sak:200431',
                  threadParts: [],
                  qualityGate: { ok: true, reasons: [] },
                  updatedAt: '2026-12-29T10:00:00.000Z',
                  createdAt: '2026-12-29T10:00:00.000Z',
                },
              },
              qualityOk: true,
              qualityReasons: [],
              threadPartsCount: 0,
              updatedAt: '2026-12-29T10:00:00.000Z',
            },
          ],
        }),
      });
    });

    await page.route('**/api/admin/publishing-studio/publish-jobs', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            jobs: [
              {
                id: 'job-1',
                caseKey: 'sak:200431',
                workflowStatus: 'scheduled',
                scheduledAt: '2026-12-30T08:00:00.000Z',
              },
            ],
          }),
        });
        return;
      }
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          channels: [{ channel: 'bluesky', status: 'scheduled', error: null }],
        }),
      });
    });

    await page.route('**/api/admin/publishing-studio/publish-jobs/job-1', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, workflowStatus: 'cancelled' }),
      });
    });

    await page.goto(E2E_PATH);
    await expect(page.getByTestId('publishing-case-suggestions')).toBeVisible();
    await page.getByTestId('open-publish-modal-sak:200431').click();
    await expect(page.getByTestId('some-publish-modal')).toBeVisible();
    await page.getByTestId('publish-schedule-button').click();
    await expect(page.getByTestId('publish-modal-status')).toContainText('planlagt');
    await page.getByTestId('cancel-publish-job-job-1').click();
  });
});