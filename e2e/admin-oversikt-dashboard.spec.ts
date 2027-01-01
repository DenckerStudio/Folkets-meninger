import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { mockAdminOversikt, mockAdminRecommendations } from './fixtures/admin-oversikt-mocks';

const ARTIFACT_DIR = '/opt/cursor/artifacts';
const E2E_PATH = '/e2e/admin-oversikt';
const OVERVIEW_API = '**/api/e2e/admin-oversikt';

async function mockOversiktApi(page: Page) {
  await page.route(OVERVIEW_API, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockAdminOversikt),
    });
  });
  await page.route('**/api/e2e/admin-oversikt/recommendations', route=>route.fulfill({status:200,json:mockAdminRecommendations}));
  await page.route('**/api/admin/oversikt', route=>route.abort());
  await page.route('**/api/admin/analytics/recommendations', route=>route.abort());
  await page.route('**/api/admin/drift/uptime', route=>route.abort());
}

test.use({serviceWorkers:'block'});

test.describe('Admin oversikt — Dagens gjøremål', () => {
  test.beforeEach(() => {
    test.skip(
      process.env.FM_ADMIN_OVERSIKT_E2E !== '1',
      'Krever FM_ADMIN_OVERSIKT_E2E=1 (CI fm-admin-steget).',
    );
  });

  test('desktop: utkast, helse og åpne neste', async ({ page }) => {
    await mockOversiktApi(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });

    await expect(page.getByTestId('admin-dagens-gjoremal')).toBeVisible();
    await expect(page.getByTestId('admin-oversikt-draft-blogginnlegg')).toContainText('2');
    await expect(page.getByTestId('admin-oversikt-health-strip')).toBeVisible();
    await expect(page.getByText('Utilgjengelig').first()).toBeVisible();
    await expect(page.getByTestId('admin-oversikt-total-loaded')).toHaveText('3');
    await expect(page.getByText('Avgrenset innlasting, ikke fullstendig telling.')).toBeVisible();
    await expect(page.getByTestId('admin-oversikt-uptime-coverage')).toContainText('3 av 5 monitorer oppe');
    await expect(page.getByTestId('admin-oversikt-uptime-coverage')).toContainText('1 venter/vedlikehold/ukjent');
    await expect(page.getByText('Hele konfigurerte organisasjonen, ikke bare FM')).toBeVisible();
    await expect(page.getByText('208+ uløste · ufullstendig')).toBeVisible();
    await expect(page.getByText('Alle tjenester er oppe')).toHaveCount(0);
    await expect(page.getByText('6 øvrige kategorier')).toBeVisible();
    await expect(page.getByText('Syntetisk anbefaling 1')).toBeVisible();
    await expect(page.getByText('Syntetisk anbefaling 4')).toHaveCount(0);
    await expect(page.getByText('Viser 3 av 4 forslag.')).toBeVisible();
    const desktop=await page.getByTestId('admin-overview-bento').evaluate(e=>{
      const q=e.querySelector('[aria-labelledby="admin-oversikt-utkast"]');
      const d=e.querySelector('[aria-labelledby="admin-oversikt-helse"]');
      return {queue:q?.getBoundingClientRect().toJSON(),drift:d?.getBoundingClientRect().toJSON(),overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth};
    });
    expect(desktop.overflow).toBe(false);
    expect(desktop.drift.x).toBeGreaterThan(desktop.queue.x);

    const nextLink = page.getByTestId('admin-oversikt-apne-neste-blogginnlegg');
    await expect(nextLink).toBeVisible();
    await expect(nextLink).toHaveAttribute(
      'href',
      '/dashboard/admin/innhold/redaksjonspult/gjennomgang?item=blogginnlegg:e2e-1',
    );
    await nextLink.click();
    await expect(page).toHaveURL(/auth\/login\?next=.*redaksjonspult%2Fgjennomgang/);
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });

    const useRealGodkjenningQueue = process.env.FM_GODKJENNING_QUEUE_E2E === '1';

    const mockWithGodkjenningNext = {
      ...mockAdminOversikt,
      drafts: {
        ...mockAdminOversikt.drafts,
        items: mockAdminOversikt.drafts.items.map((draft) =>
          draft.bucketId === 'blogginnlegg'
            ? {
                ...draft,
                nextHref: '/e2e/godkjenning-queue?item=blogginnlegg%3Ae2e-1',
              }
            : draft,
        ),
      },
    };
    await page.route(OVERVIEW_API, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockWithGodkjenningNext),
      });
    });
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    const adminNext = page.getByTestId('admin-oversikt-apne-neste-blogginnlegg');
    await expect(adminNext).toHaveAttribute(
      'href',
      '/e2e/godkjenning-queue?item=blogginnlegg%3Ae2e-1',
    );
    if (useRealGodkjenningQueue) {
      await adminNext.click();
      await expect(page).toHaveURL(/item=blogginnlegg(%3A|:)e2e-1/);
      await expect(page.getByTestId('godkjenning-review-pane')).toBeVisible();
      await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });
    }

    await expect(page.getByTestId('admin-oversikt-personvern-warning')).toBeVisible();
    await expect(page.getByText('210')).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-oversikt-desktop.png'),
      fullPage: true,
    });
  });

  test('mobil 390x844', async ({ page }) => {
    await mockOversiktApi(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });

    await expect(page.getByTestId('admin-dagens-gjoremal')).toBeVisible();
    await expect(page.getByTestId('admin-oversikt-apne-neste-debattutkast')).toBeVisible();
    const mobile=await page.getByTestId('admin-overview-bento').evaluate(e=>{
      const q=e.querySelector('[aria-labelledby="admin-oversikt-utkast"]');
      const d=e.querySelector('[aria-labelledby="admin-oversikt-helse"]');
      return {queue:q?.getBoundingClientRect().toJSON(),drift:d?.getBoundingClientRect().toJSON()};
    });
    expect(mobile.drift.y).toBeGreaterThan(mobile.queue.y);

    const nextDebatt = page.getByTestId('admin-oversikt-apne-neste-debattutkast');
    await expect(nextDebatt).toHaveAttribute(
      'href',
      '/dashboard/admin/innhold/redaksjonspult/gjennomgang?item=debattutkast:e2e-2',
    );
    await nextDebatt.click();
    await expect(page).toHaveURL(/auth\/login\?next=.*redaksjonspult%2Fgjennomgang/);
    await page.goto(E2E_PATH, { waitUntil: 'domcontentloaded' });

    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'admin-oversikt-mobile-390.png'),
      fullPage: true,
    });
  });

  test('delvis, feil, tomt og foreldet uten falsk null eller grønn status', async ({page})=>{
    await mockOversiktApi(page);
    let response:'error'|'valid'|'empty'|'malformed'|'unavailable'='error';
    await page.route(OVERVIEW_API,async route=>{
      if(response==='error')return route.fulfill({status:503,json:{error:'syntetisk'}});
      if(response==='malformed')return route.fulfill({status:200,json:{...mockAdminOversikt,drafts:{...mockAdminOversikt.drafts,totalLoaded:null}}});
      if(response==='unavailable')return route.fulfill({status:200,json:{...mockAdminOversikt,drafts:{status:'unavailable',totalLoaded:null,items:[]},health:{...mockAdminOversikt.health,uptime:{status:'unavailable'},glitchtip:{status:'unavailable'},localAi:{status:'unavailable'}},personvern:{status:'unavailable',overdue:null,approaching:null,atLimit:false}}});
      if(response==='empty')return route.fulfill({status:200,json:{...mockAdminOversikt,drafts:{status:'loaded',totalLoaded:0,items:[{bucketId:'sammendrag',label:'Sammendrag',pendingCount:0,readStatus:'loaded',nextHref:null,openAction:'neste'}]},health:{...mockAdminOversikt.health,uptime:{status:'ready',statusPageLinked:true,total:0,up:0,down:0,other:0}},personvern:{status:'ready',overdue:0,approaching:0,atLimit:false}}});
      return route.fulfill({status:200,json:{...mockAdminOversikt,drafts:{...mockAdminOversikt.drafts,items:mockAdminOversikt.drafts.items.map(item=>({...item,nextTitle:'PRIVAT-SYNTETISK-MELDING-IKKE-VIS'}))}}});
    });
    await page.goto(E2E_PATH);
    await expect(page.getByText('Kunne ikke laste oversikten.')).toBeVisible();
    await expect(page.getByTestId('admin-oversikt-total-loaded')).toHaveCount(0);
    response='valid';
    await page.getByRole('button',{name:'Prøv igjen'}).click();
    await expect(page.getByTestId('admin-oversikt-total-loaded')).toHaveText('3');
    await expect(page.getByText('PRIVAT-SYNTETISK-MELDING-IKKE-VIS')).toHaveCount(0);
    response='malformed';
    await page.getByRole('button',{name:'Oppdater oversikt'}).click();
    await expect(page.getByTestId('admin-oversikt-stale-warning')).toBeVisible();
    await expect(page.getByTestId('admin-oversikt-total-loaded')).toHaveText('3');
    response='unavailable';
    await page.getByRole('button',{name:'Oppdater oversikt'}).click();
    await expect(page.getByText('Kunne ikke laste utkastkøen.')).toBeVisible();
    await expect(page.getByTestId('admin-oversikt-total-loaded')).toHaveCount(0);
    await expect(page.getByTestId('admin-oversikt-personvern-unavailable')).toBeVisible();
    response='empty';
    await page.getByRole('button',{name:'Oppdater oversikt'}).click();
    await expect(page.getByTestId('admin-oversikt-total-loaded')).toHaveText('0');
    await expect(page.getByText('Ingen utkast funnet i den innlastede delen. Full kø er ikke bekreftet.')).toBeVisible();
    await expect(page.getByText('Ikke bekreftet',{exact:true})).toBeVisible();
    await expect(page.getByText('Alle tjenester er oppe')).toHaveCount(0);
    await expect(page.getByTestId('admin-oversikt-personvern-unavailable')).toHaveCount(0);
  });

});