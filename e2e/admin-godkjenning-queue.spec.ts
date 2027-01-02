import { test, expect } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR = process.env.FM_E2E_ARTIFACT_DIR ?? '/opt/cursor/artifacts';
const E2E_PAGE = '/e2e/godkjenning-queue';

test.describe('Admin utkastkø (samlet kø)', () => {
  test.beforeEach(async ({ request, baseURL }) => {
    test.skip(
      process.env.FM_GODKJENNING_QUEUE_E2E !== '1',
      'Krever FM_GODKJENNING_QUEUE_E2E=1 (CI fm-admin).',
    );
    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    if (base) {
      await request.post(`${base}/api/e2e/godkjenning-queue/reset`);
    }
  });


  test('Bloggutkast viser den kanoniske køen og skiller lesefeil fra tom kø', async ({page}) => {
    const reads:Array<{type:string|null;view:string|null}>=[];
    const legacyReads:string[]=[];
    const row={
      key:'blogginnlegg:fixture-1',contentType:'blogginnlegg',contentId:'fixture-1',
      title:'Syntetisk innlastet bloggutkast',ingress:'Syntetisk ingress',status:'ny',statusLabel:'Nytt',
      updatedAt:'2027-01-02T12:00:00Z',calendarAt:'2027-01-02T12:00:00Z',
      sourceCount:1,factReceiptReadiness:'mangler',priority:1,reviewHref:'#fixture',
    };
    let mode:'available'|'unavailable'|'partial'|'empty'='available';
    page.on('request',request=>{if(new URL(request.url()).pathname==='/api/admin/blog-drafts'&&request.method()==='GET')legacyReads.push(request.url());});
    await page.route('**/api/e2e/godkjenning-queue/queue?*',async route=>{
      const params=new URL(route.request().url()).searchParams;
      reads.push({type:params.get('type'),view:params.get('view')});
      expect(params.get('type')).toBe('blogginnlegg');
      const archive=params.get('view')==='archive';
      const items=mode==='available'?(archive?[{...row,key:'blogginnlegg:fixture-archived',title:'Syntetisk arkivinnlegg',status:'utløpt'}]:[row]):[];
      await route.fulfill({json:{items,weakItems:[],autoArchivedCount:0,blogReadState:mode==='unavailable'?'unavailable':mode==='partial'?'partial':'verified'}});
    });
    await page.goto(`${E2E_PAGE}?fane=blogg&fixture=canonical-blog&type=alle&item=sammendrag%3A1`,{waitUntil:'networkidle'});
    await expect(page.getByRole('tab',{name:'Bloggutkast',selected:true})).toBeVisible();
    await expect(page.getByRole('heading',{name:'Bloggutkast til vurdering'})).toBeVisible();
    await expect(page.getByRole('button',{name:'Type · Alle'})).toHaveCount(0);
    await expect(page.getByTestId('godkjenning-review-slot')).toHaveCount(0);
    await expect(page.getByText('Syntetisk innlastet bloggutkast')).toBeVisible();
    await expect(page.getByTestId('godkjenning-result-count')).toHaveText('1 utkast i innlastet kø');
    await page.getByTestId('godkjenning-queue-view-archive').click();
    await expect(page).toHaveURL(/fane=blogg.*view=archive/);
    await expect(page.getByText('Syntetisk arkivinnlegg')).toBeVisible();
    await page.goBack();
    await expect(page.getByText('Syntetisk innlastet bloggutkast')).toBeVisible();
    mode='unavailable';
    await page.getByRole('button',{name:'Oppdater'}).click();
    await expect(page.getByTestId('blog-queue-read-warning')).toContainText('køen kan ikke bekreftes tom');
    await expect(page.getByText('Ingen utkast i køen',{exact:true})).toHaveCount(0);
    await expect(page.getByTestId('godkjenning-queue-pending-count')).toHaveText('');
    mode='partial';
    await page.getByRole('button',{name:'Oppdater'}).click();
    await expect(page.getByTestId('blog-queue-read-warning')).toContainText('ufullstendig');
    await expect(page.getByText('Ingen utkast i køen',{exact:true})).toHaveCount(0);
    mode='empty';
    await page.getByRole('button',{name:'Oppdater'}).click();
    await expect(page.getByTestId('blog-queue-read-warning')).toHaveCount(0);
    await expect(page.getByText('Ingen utkast i køen',{exact:true})).toBeVisible();
    expect(reads[0]).toEqual({type:'blogginnlegg',view:'pending'});
    expect(legacyReads).toEqual([]);
  });

  test('kun til-godkjenning i hovedkø og gjenopprett fra arkiv', async ({ page, request, baseURL }) => {
    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${E2E_PAGE}?type=vurdering`, { waitUntil: 'domcontentloaded' });
    const workspace = page.getByTestId('publiseringsstudio-approval-workspace');
    await expect(workspace.getByRole('tab', { name: 'Godkjenning', selected: true })).toBeVisible();
    await expect(workspace.getByRole('heading', { name: 'Utkast til godkjenning' })).toBeVisible();
    await expect(workspace.getByTestId('godkjenning-queue-view-pending')).toBeVisible();
    await expect(page.getByTestId('godkjenning-queue-pending-count')).toHaveText('2');
    await page.getByTestId('godkjenning-queue-view-archive').click();
    await expect(page.getByTestId('godkjenning-result-count')).toHaveText('0 utkast i innlastet arkiv');

    if (base) {
      await request.post(`${base}/api/e2e/godkjenning-queue/archive`, {
        data: { action: 'archive', itemKey: 'sammendrag:900001', reason: 'E2E-test' },
      });
    }
    await page.getByTestId('godkjenning-queue-view-pending').click();
    await expect(page.getByTestId('godkjenning-result-count')).toHaveText('1 utkast i innlastet kø');
    await expect(page.getByTestId('godkjenning-open-sammendrag--900001')).toHaveCount(0);
    await page.getByTestId('godkjenning-queue-view-archive').click();
    await expect(page.getByTestId('godkjenning-restore-sammendrag--900001')).toBeVisible();
    // Keep the restore request outstanding until the user has switched back.
    let releaseRestore!: () => void;
    let restoreStarted!: () => void;
    const restoreGate = new Promise<void>((resolve) => { releaseRestore = resolve; });
    const restoreRequestStarted = new Promise<void>((resolve) => { restoreStarted = resolve; });
    await page.route('**/api/e2e/godkjenning-queue/archive', async (route) => {
      if (route.request().method() === 'POST' && route.request().postDataJSON().action === 'restore') {
        restoreStarted();
        await restoreGate;
      }
      await route.continue();
    });
    try {
      await page.getByTestId('godkjenning-restore-sammendrag--900001').click();
      await restoreRequestStarted;
      await page.getByTestId('godkjenning-queue-view-pending').click();
      await expect(page.getByTestId('godkjenning-result-count')).toHaveText('1 utkast i innlastet kø');
    } finally {
      releaseRestore();
    }
    await expect(page.getByTestId('godkjenning-open-sammendrag--900001')).toBeVisible();
    await expect(page.getByTestId('godkjenning-result-count')).toHaveText('2 utkast i innlastet kø');

    if (base) {
      await request.post(`${base}/api/e2e/godkjenning-queue/reset`);
    }
  });

  test('køoversikt: søk, arkiv, feil og utvalg har tydelig avgrensning', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/api/e2e/godkjenning-queue/queue?*', async (route) => {
      const params = new URL(route.request().url()).searchParams;
      if (params.get('q') === 'feil') {
        await route.fulfill({ status: 503, json: { error: 'Testfeil ved lasting' } });
      } else if (params.get('q') === 'ingen treff') {
        await route.fulfill({ json: { items: [], weakItems: [] } });
      } else await route.continue();
    });
    await page.goto(`${E2E_PAGE}?type=vurdering`, { waitUntil: 'networkidle' });
    const result = page.getByTestId('godkjenning-result-count');
    await expect(result).toHaveText('2 utkast i innlastet kø');
    const checkbox = page.getByTestId('godkjenning-batch-sammendrag--900001');
    await checkbox.check();
    await expect(page.getByRole('button', { name: 'Godkjenn valgte (1)' })).toBeEnabled();
    await page.getByTestId('godkjenning-queue-view-archive').click();
    await expect(result).toHaveText('0 utkast i innlastet arkiv');
    await expect(page.getByTestId('godkjenning-batch-bar')).toHaveCount(0);
    await page.getByTestId('godkjenning-queue-view-pending').click();
    await expect(checkbox).not.toBeChecked();
    await checkbox.check();
    const search = page.getByRole('searchbox', { name: 'Søk i utkastkøen' });
    await search.fill('ingen treff');
    await expect(page.getByText('Ingen treff', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Godkjenn valgte (0)' })).toBeDisabled();
    await page.getByRole('button', { name: 'Nullstill søk' }).click();
    await expect(checkbox).not.toBeChecked();
    await search.fill('feil');
    await expect(page.getByTestId('admin-godkjenning-page').getByRole('alert')).toHaveText('Testfeil ved lasting');
    await expect(result).toHaveText('Køen kunne ikke lastes.');
    await expect(page.getByText('Ingen treff', { exact: true })).toHaveCount(0);
    await expect(page.getByTestId('godkjenning-batch-bar')).toHaveCount(0);
    await page.getByRole('button', { name: 'Nullstill søk' }).click();
    await expect(result).toHaveText('2 utkast i innlastet kø');
  });

  test('batch: byttet rekkefølge etter arkivering nullstiller også skjulte valg', async ({ page }) => {
    const base = '/api/e2e/godkjenning-queue';
    let reordered = false;
    let archiveAttempts = 0;
    let expectedArchiveVersion: string;
    const submitted: string[][] = [];
    await page.route(`**${base}/queue?*`, async (route) => {
      const response = await route.fetch();
      const original = await response.json();
      const first = original.items.find((item: { key: string }) => item.key === 'sammendrag:900001');
      expectedArchiveVersion = first.sourceUpdatedAt ?? first.updatedAt;
      const fillers = Array.from({ length: 9 }, (_, i) => ({
        ...first, key: `sammendrag:synthetic-${i}`, contentId: `synthetic-${i}`,
        title: `Syntetisk utkast ${i}`,
      }));
      const items = reordered ? [...fillers.slice(1), first] : [first, ...fillers];
      await route.fulfill({ response, json: { ...original, items } });
    });
    await page.route(`**${base}/archive`, async (route) => {
      expect(route.request().postDataJSON()).toMatchObject({
        action: 'archive', itemKey: 'sammendrag:synthetic-0', expectedAt: expectedArchiveVersion,
      });
      archiveAttempts += 1;
      if (archiveAttempts === 1) {
        await route.fulfill({ status: 409, json: { error: 'Utkastet ble endret. Oppdater køen.' } });
      } else {
        reordered = true;
        await route.fulfill({ json: { ok: true } });
      }
    });
    await page.route(`**${base}/batch`, async (route) => {
      submitted.push(route.request().postDataJSON().keys);
      await route.fulfill({ json: { okCount: 1, skippedCount: 0, failed: [] } });
    });

    await page.goto(`${E2E_PAGE}?type=vurdering`, { waitUntil: 'networkidle' });
    const formerlySelected = page.getByTestId('godkjenning-batch-sammendrag--900001');
    // Keyboard dispatch must invoke the same original action as pointer input.
    const firstMenu = page.getByTestId('godkjenning-overflow-sammendrag--900001');
    await firstMenu.focus();
    await firstMenu.press('Enter');
    await page.getByRole('menuitem', { name: 'Rediger' }).press('Enter');
    await expect(page.getByTestId('godkjenning-review-pane')).toBeVisible();
    await page.getByTestId('godkjenning-back-to-list').click();
    await expect(page.getByTestId('godkjenning-review-pane')).toHaveCount(0);

    await formerlySelected.check();
    await expect(page.getByRole('button', { name: 'Godkjenn valgte (1)' })).toBeEnabled();
    const archiveMenu = page.getByTestId('godkjenning-overflow-sammendrag--synthetic-0');
    await archiveMenu.click();
    await page.getByRole('menuitem', { name: 'Arkiver' }).click();
    await expect(page.getByTestId('admin-godkjenning-page').getByRole('alert')).toHaveText('Utkastet ble endret. Oppdater køen.');
    await expect(archiveMenu).toBeVisible();
    await page.getByRole('button', { name: 'Oppdater' }).click();
    await expect(formerlySelected).not.toBeChecked();
    await formerlySelected.check();
    // A new version-checked request succeeds, refreshes the current scope and
    // invalidates earlier selections even when the filters have not changed.
    await archiveMenu.click();
    await page.getByRole('menuitem', { name: 'Arkiver' }).click();
    // Wait for row 8 to become visible before asserting the previous selection.
    await expect(page.getByTestId('godkjenning-batch-sammendrag--synthetic-8')).toBeVisible();
    await expect(formerlySelected).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Godkjenn valgte (0)' })).toBeDisabled();
    await page.getByTestId('godkjenning-queue-show-more').click();
    await expect(formerlySelected).not.toBeChecked();
    await page.getByTestId('godkjenning-batch-sammendrag--synthetic-7').check();
    await page.getByRole('button', { name: 'Godkjenn valgte (1)' }).click();
    await expect.poll(() => submitted).toEqual([['sammendrag:synthetic-7']]);
  });

  test('bloggutkast: direkte arkivlenke, historikk og utløpt gjenoppretting', async ({ page }) => {
    const base = '/api/e2e/godkjenning-queue';
    const version = '2026-12-20T09:00:00.123456Z';
    const archived = {
      key: 'blogginnlegg:e2e-expired-blog', contentType: 'blogginnlegg', contentId: 'e2e-expired-blog',
      title: 'Syntetisk utløpt bloggutkast', ingress: 'Utløpt',
      status: 'utløpt', statusLabel: 'Utløpt', updatedAt: '2026-12-20T09:00:00.123Z', sourceUpdatedAt: version,
      calendarAt: version, sourceCount: 1, factReceiptReadiness: 'klar', priority: 0,
      reviewHref: '/dashboard/admin/godkjenning?item=blogginnlegg%3Ae2e-expired-blog', hint: 'Utløpt',
      canRestoreExpiredBlog: true,
    };
    const rejected = { ...archived, key: 'blogginnlegg:e2e-rejected-blog', contentId: 'e2e-rejected-blog',
      title: 'Syntetisk avvist bloggutkast', status: 'avvist', statusLabel: 'Avvist', canRestoreExpiredBlog: false };
    const pendingBlog = { ...archived, key: 'blogginnlegg:900002', contentId: '900002',
      title: 'Syntetisk nytt bloggutkast', status: 'ny', statusLabel: 'Nytt', canRestoreExpiredBlog: false };
    const reads: Array<{ type: string | null; view: string | null }> = [];
    const restores: unknown[] = [];
    const writes: string[] = [];
    let restored = false;
    page.on('request', (request) => {
      const pathname = new URL(request.url()).pathname;
      if ((pathname.startsWith(base) || pathname === '/api/admin/blog-drafts') && request.method() !== 'GET') {
        writes.push(`${request.method()} ${pathname}`);
      }
    });
    await page.route(`**${base}/queue?*`, async (route) => {
      const params = new URL(route.request().url()).searchParams;
      reads.push({ type: params.get('type'), view: params.get('view') });
      expect(params.get('type')).toBe('blogginnlegg');
      const items = params.get('view') === 'archive'
        ? (restored ? [rejected] : [archived, rejected])
        : (restored ? [pendingBlog, { ...archived, status: 'ny', statusLabel: 'Nytt', canRestoreExpiredBlog: false }] : [pendingBlog]);
      await route.fulfill({ json: { items, weakItems: [], autoArchivedCount: 0, blogReadState: 'verified' } });
    });
    await page.route('**/api/admin/blog-drafts', async (route) => {
      expect(route.request().method()).toBe('PATCH');
      restores.push(route.request().postDataJSON());
      restored = true;
      await route.fulfill({ json: { ok: true } });
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${E2E_PAGE}?fane=blogg`, { waitUntil: 'networkidle' });
    const archiveLink = page.getByTestId('blog-queue-link-archive');
    const pendingLink = page.getByTestId('blog-queue-link-pending');
    await expect(archiveLink).toHaveAttribute('href', `${E2E_PAGE}?fane=godkjenning&type=blogginnlegg&view=archive`);
    await expect(pendingLink).toHaveAttribute('href', `${E2E_PAGE}?fane=godkjenning&type=blogginnlegg&view=pending`);
    await expect(archiveLink).toContainText('ikke publisering');
    await archiveLink.click();
    const archiveButton = page.getByTestId('godkjenning-queue-view-archive');
    const pendingButton = page.getByTestId('godkjenning-queue-view-pending');
    const expiredRestore = page.getByTestId('godkjenning-restore-blogginnlegg--e2e-expired-blog');
    const rejectedRow = page.getByTestId('godkjenning-queue-row-blogginnlegg--e2e-rejected-blog');
    const pendingRow = page.getByTestId('godkjenning-queue-row-blogginnlegg--900002');
    await expect(archiveButton).toHaveAttribute('aria-pressed', 'true');
    await expect(expiredRestore).toBeVisible();
    await expect(rejectedRow).toBeVisible();
    await expect(rejectedRow.getByRole('button', { name: 'Gjenopprett' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Type · Blogginnlegg' })).toBeVisible();
    await expect(pendingRow).toHaveCount(0);
    expect(reads[0]).toEqual({ type: 'blogginnlegg', view: 'archive' });
    await page.goBack();
    await expect(archiveLink).toBeVisible();
    await page.goForward();
    await expect(expiredRestore).toBeVisible();
    await page.reload({ waitUntil: 'networkidle' });
    await expect(expiredRestore).toBeVisible();
    await expect(archiveButton).toHaveAttribute('aria-pressed', 'true');
    await pendingButton.click();
    await expect(page).toHaveURL(/view=pending/);
    await expect(pendingRow).toBeVisible();
    await expect(expiredRestore).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/view=archive/);
    await expect(expiredRestore).toBeVisible();
    await page.goForward();
    await expect(page).toHaveURL(/view=pending/);
    await expect(pendingRow).toBeVisible();
    await page.goBack();
    await expect(expiredRestore).toBeVisible();
    expect(writes).toEqual([]);
    await expiredRestore.click();
    await expect(rejectedRow).toBeVisible();
    await expect(expiredRestore).toHaveCount(0);
    expect(restores).toEqual([{ action: 'restore', id: 'e2e-expired-blog', expectedAt: version }]);
    expect(writes).toEqual(['PATCH /api/admin/blog-drafts']);
    await pendingButton.click();
    await expect(page.getByTestId('godkjenning-open-blogginnlegg--e2e-expired-blog')).toBeVisible();

    // Blog tab's other entry point navigates directly to pending.
    await page.goto(`${E2E_PAGE}?fane=blogg`, { waitUntil: 'networkidle' });
    await pendingLink.click();
    await expect(pendingRow).toBeVisible();
    await expect(pendingButton).toHaveAttribute('aria-pressed', 'true');
    expect(writes).toHaveLength(1);
  });

  test('visningsbytte beholder type, item, pollId og id i dyplenker', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const params = new URLSearchParams({
      fane: 'godkjenning', type: 'blogginnlegg', view: 'archive', item: 'blogginnlegg:900002',
      pollId: 'e2e-poll-keep', id: 'e2e-id-keep',
    });
    await page.goto(`${E2E_PAGE}?${params.toString()}`, { waitUntil: 'networkidle' });
    await expect(page.getByTestId('godkjenning-review-pane')).toBeVisible();
    await page.getByTestId('godkjenning-queue-view-pending').click();
    await expect(page).toHaveURL(/view=pending/);
    for (const key of ['fane', 'type', 'item', 'pollId', 'id']) {
      expect(new URL(page.url()).searchParams.get(key)).toBe(params.get(key));
    }
    await page.goBack();
    await expect(page.getByTestId('godkjenning-queue-view-archive')).toHaveAttribute('aria-pressed', 'true');
    for (const key of ['fane', 'type', 'item', 'pollId', 'id']) {
      expect(new URL(page.url()).searchParams.get(key)).toBe(params.get(key));
    }
  });

  test('bloggens faktagrunnlag vises ærlig før godkjenning på mobil og desktop', async ({ page }) => {
    const scenarios = [
      { width: 390, height: 844, kind: 'missing', label: 'Ingen faktakvittering vedlagt' },
      { width: 1440, height: 900, kind: 'structured', label: 'Strukturert grunnlagsnotat' },
      { width: 390, height: 844, kind: 'conflict', label: 'Strukturert grunnlagsnotat' },
    ] as const;
    const writes: string[] = [];
    let scenario: string = 'missing';
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.startsWith('/api/') && !['GET', 'HEAD'].includes(request.method())) {
        writes.push(request.method() + ' ' + new URL(request.url()).pathname);
      }
    });
    await page.route('**/api/e2e/godkjenning-queue/review?*', async (route) => {
      const response = await route.fetch();
      const result = await response.json();
      const empty = scenario === 'missing';
      const conflict = scenario === 'conflict';
      const parsed = empty ? { kind: 'empty' } : {
        kind: 'structured',
        summary: 'Syntetisk grunnlagsnotat.',
        sources: [
          { label: 'Syntetisk dokument', url: 'https://example.invalid/dokument' },
          ...(conflict ? [{ label: 'Lenke med syntetiske innloggingsopplysninger', url: 'https://test:test@example.invalid/invalid' }] : []),
        ],
        verifiedNumbers: [{ label: 'Beløp', value: '10 kr', ...(conflict ? {} : { source: 'Dokument 1' }) }],
        verifiedDates: [],
        attributionChecks: [{ actor: 'Syntetisk aktør', ok: !conflict, ...(conflict ? { note: 'Kildene er uenige' } : {}) }],
        counterpart: { status: conflict ? 'missing' : 'present' },
        warnings: conflict ? ['To kilder oppgir ulike beløp.'] : [],
      };
      const receipt = empty ? null : JSON.stringify({ synthetic: true, internal_detail: 'Originalt testfelt' });
      result.detail.factReceiptParsed = parsed;
      result.detail.factReceiptRaw = receipt;
      result.detail.draft.factReceipt = receipt;
      result.detail.draft.sources = empty ? [] : [
        { label: 'Kildelenke i utkastet', url: 'https://example.invalid/utkast' },
        ...(conflict ? [{ label: 'Ugyldig lenke', url: 'javascript:alert(1)' }] : []),
      ];
      await route.fulfill({ response, json: result });
    });

    for (const fixture of scenarios) {
      scenario = fixture.kind;
      await page.setViewportSize({ width: fixture.width, height: fixture.height });
      await page.goto(`${E2E_PAGE}?type=blogginnlegg&item=blogginnlegg%3A900002`, { waitUntil: 'networkidle' });
      const pane = page.getByTestId('godkjenning-review-pane');
      const evidence = pane.getByTestId('blog-evidence-review');
      await expect(evidence).toBeVisible();
      await expect(evidence.getByTestId('blog-evidence-receipt-label')).toHaveText(fixture.label);
      await expect(evidence.getByTestId('blog-evidence-draft-links')).toHaveText(fixture.kind === 'missing' ? '0' : '1');
      await expect(evidence.getByTestId('blog-evidence-receipt-links')).toHaveText(fixture.kind === 'missing' ? '0' : '1');
      await expect(evidence).toContainText('ikke en uavhengig faktasjekk');
      const attention = evidence.getByTestId('blog-evidence-attention');
      if (fixture.kind === 'missing') await expect(attention).toContainText('Ingen gyldige nettlenker');
      else if (fixture.kind === 'conflict') {
        await expect(attention).toContainText('To kilder oppgir ulike beløp.');
        await expect(attention).toContainText('Motpart mangler');
        await expect(attention).toContainText('Syntetisk aktør');
        await expect(attention).toContainText('mangler kildehenvisning');
      } else await expect(attention).toHaveCount(0);

      await page.screenshot({ path: path.join(ARTIFACT_DIR, `blog-evidence-${fixture.kind}-synthetic.png`), fullPage: true });
      const edit = pane.getByRole('button', { name: 'Rediger utkast', exact: true });
      await expect(edit).toBeVisible();
      const approve = pane.getByRole('button', { name: 'Godkjenn', exact: true });
      await expect(approve).toBeVisible();
      const layout = await page.evaluate(() => ({ width: window.innerWidth, scroll: document.documentElement.scrollWidth }));
      expect(layout.scroll).toBeLessThanOrEqual(layout.width);
      const evidenceBox = await evidence.boundingBox();
      const approveBox = await approve.boundingBox();
      expect(evidenceBox).not.toBeNull();
      expect(approveBox).not.toBeNull();
      expect(evidenceBox!.y).toBeLessThan(approveBox!.y);

      await evidence.getByText('Åpne kilder og faktakvittering', { exact: true }).click();
      if (fixture.kind === 'missing') {
        await expect(evidence.getByText('Ingen faktakvittering vedlagt ennå')).toBeVisible();
      } else {
        await expect(evidence.getByRole('link', { name: 'Syntetisk dokument' })).toHaveAttribute('href', 'https://example.invalid/dokument');
        await expect(evidence.getByRole('link', { name: 'Kildelenke i utkastet' })).toBeVisible();
        if (fixture.kind === 'conflict') {
          await expect(evidence.getByText(/2 vedlagte lenker vises ikke/)).toBeVisible();
          await expect(evidence.getByRole('link', { name: 'Ugyldig lenke' })).toHaveCount(0);
          await expect(evidence.getByRole('link', { name: 'Lenke med syntetiske innloggingsopplysninger' })).toHaveCount(0);
        }
        await evidence.getByText('Originalt grunnlagsnotat (internt)', { exact: true }).click();
        await expect(evidence.getByText(/Originalt testfelt/)).toBeVisible();
      }
      await edit.click();
      await expect(pane.getByRole('button', { name: 'Lagre utkast' })).toBeVisible();
      await expect(evidence).toBeVisible();
      await pane.getByRole('button', { name: 'Avbryt' }).click();
      await expect(edit).toBeVisible();
    }
    // The secondary Bloggutkast list uses the same compact evidence block,
    // retaining original note access and its own established edit entry.
    await page.route('**/api/admin/blog-drafts?*', async (route) => {
      expect(route.request().method()).toBe('GET');
      const raw = JSON.stringify({ summary: 'Syntetisk notat for listen', sources: [{ label: 'Testkilde', url: 'https://example.invalid/dokument' }], internal_detail: 'Originalt notatfelt i listen' });
      await route.fulfill({ json: {
        drafts: [{
          id: 'e2e-list-blog', slug: 'e2e-list-blog', title: 'Syntetisk listeutkast',
          excerpt: 'Ingress', bodyMarkdown: 'Brødtekst', sources: [], reviewState: 'ny',
          factReceipt: raw, createdAt: new Date().toISOString(), updatedAt: '2026-12-20T09:00:00Z',
          expiredAt: null, restoredAt: null, payloadAdminUrl: null, categorySlug: null, argumentMap: null,
          isMilestone: false,
        }],
        cmsConfigured: true, editEnabled: true,
      } });
    });
    await page.goto(`${E2E_PAGE}?fane=blogg&fixture=blog-review`, { waitUntil: 'networkidle' });
    const listEvidence = page.getByTestId('blog-evidence-review');
    await expect(listEvidence.getByTestId('blog-evidence-receipt-label')).toHaveText('Strukturert grunnlagsnotat');
    await expect(listEvidence.getByText(/Originalt notatfelt i listen/)).toBeHidden();
    await listEvidence.getByText('Åpne kilder og faktakvittering', { exact: true }).click();
    await expect(listEvidence.getByRole('link', { name: 'Testkilde' })).toBeVisible();
    await listEvidence.getByText('Originalt grunnlagsnotat (internt)', { exact: true }).click();
    await expect(listEvidence.getByText(/Originalt notatfelt i listen/)).toBeVisible();
    await page.getByRole('button', { name: 'Rediger her', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Lagre utkast' })).toBeVisible();
    await expect(listEvidence).toBeVisible();
    await page.getByRole('button', { name: 'Avbryt' }).click();
    expect(writes).toEqual([]);
  });

  test('godkjenning i studio og gammel kø krever admininnlogging', async ({ request, baseURL }) => {
    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    test.skip(!base, 'Mangler PLAYWRIGHT_BASE_URL');
    for (const path of [
      '/dashboard/admin/innhold/publiseringsstudio?fane=godkjenning&type=vurdering&item=sammendrag%3A900001',
      '/dashboard/admin/godkjenning?type=vurdering&item=sammendrag%3A900001',
      '/dashboard/admin/innhold/publiseringsstudio?fane=godkjenning&type=blogginnlegg&view=archive',
      '/dashboard/admin/godkjenning?type=blogginnlegg&view=archive',
    ]) {
      const response = await request.get(new URL(path, base).toString(), { maxRedirects: 0 });
      expect(response.status()).toBe(307);
      const target = new URL(response.headers().location!, base);
      expect(target.pathname).toBe('/auth/login');
      expect(target.searchParams.get('next')).toBe(path);
    }
    // These are unauthenticated probes against the test admin server only.
    const read = await request.get(new URL('/api/admin/redaksjonspult/queue?type=blogginnlegg&view=archive', base).toString());
    expect(read.status()).toBe(401);
    expect(await read.json()).toMatchObject({ error: 'Du må være logget inn' });
    const restore = await request.patch(new URL('/api/admin/blog-drafts', base).toString(), {
      data: { action: 'restore', id: 'e2e-nonexistent-unauthenticated', expectedAt: '2026-12-20T09:00:00Z' },
    });
    expect(restore.status()).toBe(401);
    expect(await restore.json()).toMatchObject({ error: 'Du må være logget inn' });
  });

  test('desktop: filtrer, split-view, godkjenn/avvis og batch-godkjenn sammendrag', async ({
    page,
    request,
    baseURL,
  }) => {
    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    await page.emulateMedia({ colorScheme: 'light' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${E2E_PAGE}?type=vurdering&pollId=e2e-poll-keep`, {
      waitUntil: 'domcontentloaded',
    });

    await expect(page).toHaveURL(/pollId=e2e-poll-keep/);

    await expect(page.getByTestId('admin-godkjenning-page')).toBeVisible();
    await expect(page.getByTestId('godkjenning-queue-list')).toBeVisible();
    await expect(page.getByTestId('godkjenning-queue-pending-count')).toHaveText('2');

    const summaryKey = 'sammendrag--900001';
    await page.getByTestId(`godkjenning-open-${summaryKey}`).click();
    await expect(page.getByTestId('godkjenning-review-pane')).toBeVisible();
    await page
      .getByTestId('godkjenning-review-pane')
      .getByRole('button', { name: 'Godkjenn', exact: true })
      .click();
    await page
      .getByTestId('godkjenning-review-pane')
      .getByRole('button', { name: 'Lagre tilbakemelding' })
      .click();
    await expect(page.getByText('Takk, tilbakemeldingen er lagret.')).toBeVisible();
    await expect(page.getByTestId(`godkjenning-open-${summaryKey}`)).toHaveCount(0);
    await expect(page.getByTestId('godkjenning-queue-pending-count')).toHaveText('1');

    if (base) {
      await request.post(`${base}/api/e2e/godkjenning-queue/reset`);
    }
    await page.goto(`${E2E_PAGE}?type=vurdering&pollId=e2e-poll-keep`, {
      waitUntil: 'domcontentloaded',
    });

    await page.getByTestId(`godkjenning-open-${summaryKey}`).click();
    await expect(page.getByTestId('godkjenning-review-pane')).toBeVisible();
    await page.getByTestId('godkjenning-back-to-list').click();
    await expect(page.getByTestId('godkjenning-review-pane')).toBeHidden();

    await page.goto(`${E2E_PAGE}?type=blogg-redaksjon`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('godkjenning-open-blogginnlegg--900002').click();
    await expect(page.getByTestId('godkjenning-review-pane')).toBeVisible();
    await expect(page.getByTestId('godkjenning-review-pane').locator('h1')).toHaveText('E2E bloggutkast');
    await page.getByTestId('godkjenning-back-to-list').click();
    await expect(page.getByTestId('godkjenning-open-blogginnlegg--900002')).toBeVisible();

    await page.getByTestId('godkjenning-open-blogginnlegg--900002').click();
    await page
      .getByTestId('godkjenning-review-pane')
      .getByRole('button', { name: 'Godkjenn', exact: true })
      .click();
    await page
      .getByTestId('godkjenning-review-pane')
      .getByRole('button', { name: 'Lagre tilbakemelding' })
      .click();
    await expect(page.getByTestId('blog-approval-channel-drafts')).toBeVisible();
    const someBtn = page.getByTestId('blog-approval-channel-some');
    await someBtn.click();
    await expect(someBtn).toHaveText(/SoMe-utkast klare/);
    await expect(someBtn).toBeDisabled();
    const shlinkBtn = page.getByTestId('blog-approval-channel-shlink');
    await shlinkBtn.click();
    await expect(shlinkBtn).toHaveText(/Kortlenke kopiert|Kortlenke klar/);
    await expect(shlinkBtn).toBeDisabled();
    await page.getByTestId('blog-approval-channel-done').click();
    await expect(page.getByTestId('blog-approval-channel-drafts')).toBeHidden();

    if (base) {
      await request.post(`${base}/api/e2e/godkjenning-queue/reset`);
    }
    await page.goto(`${E2E_PAGE}?type=blogg-redaksjon`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('godkjenning-open-blogginnlegg--900002').click();
    await page.getByRole('button', { name: /Forkast \/ arkiver/ }).click();
    await expect(page.getByText('Utkastet er avvist.')).toBeVisible();

    await page.goto(`${E2E_PAGE}?type=vurdering&pollId=e2e-poll-keep`, {
      waitUntil: 'domcontentloaded',
    });
    await expect(page).toHaveURL(/pollId=e2e-poll-keep/);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-desktop-light.png'),
      fullPage: true,
    });

    await page.emulateMedia({ colorScheme: 'dark' });
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-desktop-dark.png'),
      fullPage: true,
    });

    await page.getByTestId('godkjenning-batch-sammendrag--900001').check();
    await page.getByTestId('godkjenning-batch-bar').getByRole('button', { name: /Godkjenn valgte/ }).click();
    await expect(page.getByText(/Godkjente 1 utkast/)).toBeVisible();
    await expect(page.getByTestId('godkjenning-queue-pending-count')).toHaveText('1');
    await expect(page.getByTestId('godkjenning-open-sammendrag--900001')).toHaveCount(0);

    if (base) {
      const skipRes = await request.post(`${base}/api/e2e/godkjenning-queue/batch`, {
        data: { action: 'approve_vurdering', keys: ['sammendrag:900001'] },
      });
      expect(skipRes.ok()).toBeTruthy();
      const skipBody = (await skipRes.json()) as { skippedCount?: number };
      expect(skipBody.skippedCount).toBe(1);
    }
  });

  test('mobil: enkelt forhåndsvisning, tilbake til liste, godkjenn og avvis blogg', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${E2E_PAGE}?type=blogg-redaksjon`, { waitUntil: 'domcontentloaded' });

    await page.getByTestId('godkjenning-open-blogginnlegg--900002').click();
    await expect(page.getByTestId('godkjenning-review-slot')).toBeVisible();
    await expect(page.getByTestId('godkjenning-queue-list')).toBeHidden();

    await page.emulateMedia({ colorScheme: 'light' });
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-light.png'),
      fullPage: true,
    });

    await page.getByTestId('godkjenning-back-to-list').click();
    await expect(page.getByTestId('godkjenning-queue-list')).toBeVisible();

    await page.getByTestId('godkjenning-open-blogginnlegg--900002').click();
    await page.getByRole('button', { name: /Forkast \/ arkiver/ }).click();
    await expect(page.getByText('Utkastet er avvist.')).toBeVisible();

    await page.emulateMedia({ colorScheme: 'dark' });
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-dark.png'),
      fullPage: true,
    });
  });

  test('mobil: godkjenn og avvis oversettelse i samlet kø', async ({ page, request, baseURL }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(
      `${E2E_PAGE}?type=vurdering&item=${encodeURIComponent('oversettelse:e2e-issue-2:nn')}`,
      { waitUntil: 'domcontentloaded' },
    );

    await expect(page.getByTestId('godkjenning-review-pane')).toBeVisible();
    const bar = page.getByTestId('admin-mobile-draft-actions');
    await expect(bar.getByRole('button', { name: 'Godkjenn oversettelse' })).toBeVisible();
    await expect(bar.getByRole('button', { name: 'Avvis oversettelse' })).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-oversettelse-before.png'),
      fullPage: true,
    });

    const approvePatch = page.waitForRequest(
      (req) =>
        req.method() === 'PATCH' &&
        req.url().includes('/api/e2e/godkjenning-queue/issue-translations'),
    );
    await bar.getByRole('button', { name: 'Godkjenn oversettelse' }).click();
    const approveReq = await approvePatch;
    expect(approveReq.postDataJSON()).toMatchObject({
      issueId: 'e2e-issue-2',
      lang: 'nn',
      published: true,
    });
    await expect(page.getByTestId('godkjenning-open-oversettelse--e2e-issue-2--nn')).toHaveCount(0);

    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    if (base) {
      await request.post(`${base}/api/e2e/godkjenning-queue/reset`);
    }
    await page.goto(
      `${E2E_PAGE}?type=vurdering&item=${encodeURIComponent('oversettelse:e2e-issue-2:nn')}`,
      { waitUntil: 'domcontentloaded' },
    );

    const dismissPatch = page.waitForRequest(
      (req) =>
        req.method() === 'PATCH' &&
        req.url().includes('/api/e2e/godkjenning-queue/issue-translations'),
    );
    await page
      .getByTestId('admin-mobile-draft-actions')
      .getByRole('button', { name: 'Avvis oversettelse' })
      .click();
    const dismissReq = await dismissPatch;
    const dismissBody = dismissReq.postDataJSON() as {
      action?: string;
      issueId?: string;
      lang?: string;
    };
    expect(dismissBody.action).toBe('dismiss');
    expect(dismissBody.issueId).toBe('e2e-issue-2');
    expect(dismissBody.lang).toBe('nn');
    await expect(page.getByTestId('godkjenning-open-oversettelse--e2e-issue-2--nn')).toHaveCount(0);
  });

  test('mobil: sak-utkast godkjenn SEO og avvis i samlet kø', async ({ page, request, baseURL }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(
      `${E2E_PAGE}?type=sak-utkast&item=${encodeURIComponent('sak-utkast:e2e-sak-1')}`,
      { waitUntil: 'domcontentloaded' },
    );

    const bar = page.getByTestId('admin-mobile-draft-actions');
    await expect(bar.getByRole('button', { name: 'Godkjenn SEO' })).toBeVisible();
    await expect(bar.getByRole('button', { name: 'Avvis utkast' })).toBeVisible();
    await expect(bar.getByRole('checkbox')).toBeVisible();
    await expect(bar.getByRole('button', { name: 'Godkjenn SEO' })).toBeEnabled();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-sak-utkast-before.png'),
      fullPage: true,
    });

    const approvePatch = page.waitForRequest(
      (req) =>
        req.method() === 'PATCH' &&
        req.url().includes('/api/e2e/godkjenning-queue/issue-content-drafts'),
    );
    await bar.getByRole('button', { name: 'Godkjenn SEO' }).click();
    const approveReq = await approvePatch;
    expect(approveReq.postDataJSON()).toMatchObject({
      issueId: 'e2e-sak-1',
      published: true,
    });
    await page.goto(`${E2E_PAGE}?type=sak-utkast`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('godkjenning-open-sak-utkast--e2e-sak-1')).toHaveCount(0);

    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    if (base) {
      await request.post(`${base}/api/e2e/godkjenning-queue/reset`);
    }
    await page.goto(
      `${E2E_PAGE}?type=sak-utkast&item=${encodeURIComponent('sak-utkast:e2e-sak-1')}`,
      { waitUntil: 'domcontentloaded' },
    );

    const dismissPatch = page.waitForRequest(
      (req) =>
        req.method() === 'PATCH' &&
        req.url().includes('/api/e2e/godkjenning-queue/issue-content-drafts'),
    );
    await page
      .getByTestId('admin-mobile-draft-actions')
      .getByRole('button', { name: 'Avvis utkast' })
      .click();
    const dismissReq = await dismissPatch;
    expect(dismissReq.postDataJSON()).toMatchObject({
      action: 'dismiss_queue',
      issueId: 'e2e-sak-1',
    });
    await page.goto(`${E2E_PAGE}?type=sak-utkast`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('godkjenning-open-sak-utkast--e2e-sak-1')).toHaveCount(0);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-sak-utkast.png'),
      fullPage: true,
    });
  });

  test('mobil: Om FM publiser og forkast i samlet kø', async ({ page, request, baseURL }) => {
    page.on('dialog', (dialog) => dialog.accept());
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(
      `${E2E_PAGE}?type=om-folkets-meninger&item=${encodeURIComponent('om-folkets-meninger:e2e-about-1')}`,
      { waitUntil: 'domcontentloaded' },
    );

    const bar = page.getByTestId('admin-mobile-draft-actions');
    await expect(bar.getByRole('button', { name: 'Publiser' })).toBeVisible();
    await expect(bar.getByRole('button', { name: 'Forkast' })).toBeVisible();
    await expect(bar.getByRole('link', { name: /Payload/ })).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-om-fm-before.png'),
      fullPage: true,
    });

    const publishPatch = page.waitForRequest(
      (req) =>
        req.method() === 'PATCH' &&
        req.url().includes('/api/e2e/godkjenning-queue/about-pending'),
    );
    await bar.getByRole('button', { name: 'Publiser' }).click();
    const publishReq = await publishPatch;
    expect(publishReq.postDataJSON()).toMatchObject({
      id: 'e2e-about-1',
      action: 'publish',
      share_on_bluesky: true,
    });
    await expect(page.getByTestId('godkjenning-open-om-folkets-meninger--e2e-about-1')).toHaveCount(
      0,
    );

    const base = baseURL ?? process.env.PLAYWRIGHT_BASE_URL;
    if (base) {
      await request.post(`${base}/api/e2e/godkjenning-queue/reset`);
    }
    await page.goto(
      `${E2E_PAGE}?type=om-folkets-meninger&item=${encodeURIComponent('om-folkets-meninger:e2e-about-1')}`,
      { waitUntil: 'domcontentloaded' },
    );

    const discardPatch = page.waitForRequest(
      (req) =>
        req.method() === 'PATCH' &&
        req.url().includes('/api/e2e/godkjenning-queue/about-pending'),
    );
    await page.getByTestId('admin-mobile-draft-actions').getByRole('button', { name: 'Forkast' }).click();
    const discardReq = await discardPatch;
    expect(discardReq.postDataJSON()).toMatchObject({
      id: 'e2e-about-1',
      action: 'discard',
    });
    await expect(page.getByTestId('godkjenning-open-om-folkets-meninger--e2e-about-1')).toHaveCount(0);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'godkjenning-queue-mobile-om-fm.png'),
      fullPage: true,
    });
  });
});