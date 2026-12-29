import { expect, test } from '@playwright/test';

const E2E_PATH = '/e2e/publiseringsstudio-publish-modal';

test.describe('Publiseringsstudio publiseringsmodal', () => {
  test('planlegger, publiserer nå, avbryter og prøver på nytt', async ({ page }) => {
    test.skip(
      process.env.FM_PUBLISHING_STUDIO_E2E_PUBLISH !== '1',
      'Krever FM_PUBLISHING_STUDIO_E2E_PUBLISH=1.',
    );

    const publishCalls: Array<{ method: string; url: string; body?: unknown }> = [];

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
                  bodyText:
                    'MDG foreslår forbud mot fossilreklame. Komiteen tilrår nei. Behandling 7. januar 2027.',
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
                  threadParts: [
                    { partIndex: 0, bodyText: 'MDG foreslår forbud mot fossilreklame.' },
                    { partIndex: 1, bodyText: 'Behandling 7. januar 2027.' },
                  ],
                  qualityGate: { ok: true, reasons: [], checkedAt: '2026-12-29T10:00:00.000Z' },
                  updatedAt: '2026-12-29T10:00:00.000Z',
                  createdAt: '2026-12-29T10:00:00.000Z',
                },
                x: {
                  id: '22222222-2222-4222-8222-222222222222',
                  channel: 'x',
                  workflowStatus: 'til_godkjenning',
                  bodyText: 'MDG foreslår forbud mot fossilreklame.',
                  linkUrl: 'https://lenke.folkets-meninger.no/abc',
                  hashtags: ['#FolketsMeninger'],
                  relatedKind: 'sak',
                  relatedId: '200431',
                  relatedTitle: 'Fossilreklame',
                  scheduledAt: null,
                  postizDraftRef: null,
                  generationFingerprint: 'sak:200431:soon:2027-01-07:x',
                  autoSourceKind: 'stortinget_activity',
                  internalFactReceipt: {},
                  caseKey: 'sak:200431',
                  threadParts: [
                    { partIndex: 0, bodyText: 'MDG foreslår forbud mot fossilreklame.' },
                    { partIndex: 1, bodyText: 'Behandling 7. januar 2027.' },
                  ],
                  qualityGate: { ok: true, reasons: [], checkedAt: '2026-12-29T10:00:00.000Z' },
                  updatedAt: '2026-12-29T10:00:00.000Z',
                  createdAt: '2026-12-29T10:00:00.000Z',
                },
              },
              qualityOk: true,
              qualityReasons: [],
              threadPartsCount: 2,
              updatedAt: '2026-12-29T10:00:00.000Z',
            },
          ],
        }),
      });
    });

    await page.route('**/api/admin/publishing-studio/publish-jobs**', async (route) => {
      const req = route.request();
      publishCalls.push({
        method: req.method(),
        url: req.url(),
        body: req.postDataJSON(),
      });

      if (req.method() === 'GET') {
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

      if (req.method() === 'PATCH' && req.url().includes('job-1')) {
        const body = req.postDataJSON() as { action?: string };
        if (body.action === 'cancel') {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ ok: true, workflowStatus: 'cancelled' }),
          });
          return;
        }
        if (body.action === 'reschedule') {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              ok: true,
              workflowStatus: 'scheduled',
              scheduledAt: '2026-12-31T09:00:00.000Z',
            }),
          });
          return;
        }
        if (body.action === 'retry') {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              ok: true,
              workflowStatus: 'scheduled',
              channels: [
                { channel: 'x', status: 'scheduled', error: null },
                { channel: 'bluesky', status: 'failed', error: 'timeout' },
              ],
            }),
          });
          return;
        }
      }

      if (req.method() === 'POST') {
        const body = req.postDataJSON() as { publish_now?: boolean };
        if (body.publish_now) {
          await route.fulfill({
            status: 201,
            contentType: 'application/json',
            body: JSON.stringify({
              ok: true,
              job: { id: 'job-now' },
              channels: [
                { channel: 'bluesky', status: 'published', error: null },
                { channel: 'x', status: 'failed', error: 'Postiz feil' },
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
            job: { id: 'job-1' },
            channels: [{ channel: 'bluesky', status: 'scheduled', error: null }],
          }),
        });
      }
    });

    await page.goto(E2E_PATH);
    await expect(page.getByTestId('publishing-case-suggestions')).toBeVisible();
    await page.getByTestId('open-publish-modal-sak:200431').click();
    await expect(page.getByTestId('some-publish-modal')).toBeVisible();

    await page.getByTestId('publish-schedule-button').click();
    await expect(page.getByTestId('publish-modal-status')).toContainText('planlagt');

    const schedulePost = publishCalls.find((c) => c.method === 'POST');
    expect(schedulePost?.body).toMatchObject({
      previews: {
        bluesky: expect.objectContaining({
          thread_parts: expect.any(Array),
        }),
      },
    });

    await page.getByTestId('publish-now-button').click();
    await expect(page.getByTestId('publish-status-x')).toContainText('Feilet');

    await page.getByTestId('publish-retry-x').click();
    expect(publishCalls.some((c) => c.method === 'PATCH' && c.url.includes('job-now'))).toBe(
      true,
    );

    await page.getByRole('button', { name: 'Lukk' }).click();
    await expect(page.getByTestId('some-publish-modal')).toHaveCount(0);

    await page.getByTestId('cancel-publish-job-job-1').click();
    expect(publishCalls.some((c) => (c.body as { action?: string })?.action === 'cancel')).toBe(
      true,
    );

    await page.getByTestId('reschedule-input-job-1').fill('2026-12-31T10:00');
    await page.getByTestId('reschedule-input-job-1').blur();
    expect(
      publishCalls.some((c) => (c.body as { action?: string })?.action === 'reschedule'),
    ).toBe(true);
  });
});