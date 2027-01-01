import { expect, test } from '@playwright/test';

const rows = [
  { id: '10000000-0000-4000-8000-000000000001', title: 'Syntetisk driftsfeil', type: 'ops_error', severity: 'error', body: 'Syntetisk varsel uten personopplysninger.', url: '/dashboard/admin/drift', read_at: null as string | null, created_at: '2026-12-31T10:00:00Z' },
  { id: '10000000-0000-4000-8000-000000000002', title: 'Syntetisk blogg', type: 'blog', severity: 'info', body: 'Syntetisk publiseringshendelse.', url: 'https://example.invalid/unsafe', read_at: null as string | null, created_at: '2026-12-30T12:00:00Z' },
];
const types = ['approval','blog','new_user','ops_error','newsletter'];

for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
  test('admin varselinnboks på ' + viewport.width + 'px', async ({ browser }) => {
    const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
    const page = await context.newPage();
    const items = rows.map((row) => ({ ...row }));
    const prefs = types.map((type) => ({ type, enabled: true }));
    let failList = true;
    let failMark = true;
    let failPrefs = true;
    let countMissing = true;
    let unexpected = 0;
    await context.route('**/api/**', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const method = request.method();
      const json = (body: unknown, status = 200) => route.fulfill({ status, json: body });
      if (url.pathname === '/api/e2e/admin-notifications/unread-count') return countMissing ? json({}, 503) : json({count: items.filter((row) => !row.read_at).length});
      if (url.pathname === '/api/e2e/admin-notifications' && method === 'GET') return failList ? json({}, 503) : json({ items: items.filter((row) => url.searchParams.get('unreadOnly') !== '1' || !row.read_at) });
      if (url.pathname === '/api/e2e/admin-notifications' && method === 'PATCH') {
        if (failMark) return json({}, 503);
        const row = items.find((item) => item.id === request.postDataJSON().id);
        if (row) row.read_at = '2027-01-01T12:00:00Z';
        return json({ ok: true });
      }
      if (url.pathname === '/api/e2e/admin-notifications/mark-all-read' && method === 'POST') {
        if (failMark) return json({}, 503);
        items.forEach((item) => { item.read_at = '2027-01-01T12:00:00Z'; });
        return json({ updated: 2 });
      }
      if (url.pathname === '/api/e2e/admin-notifications/preferences') {
        if (failPrefs) return json({}, 503);
        if (method === 'PUT') {
          for (const change of request.postDataJSON().preferences) {
            const pref = prefs.find((item) => item.type === change.type);
            if (pref) pref.enabled = change.enabled;
          }
        }
        return json({preferences: prefs});
      }
      unexpected++;
      return route.abort();
    });
    await context.route('**/dashboard/**', (route) => route.abort());
    await page.goto('/e2e/admin-notifications');
    const inbox = page.getByRole('region', { name: 'Felles varselinnboks' });
    await expect(inbox.getByText('Kunne ikke hente varsler.')).toBeVisible();
    await expect(inbox.getByText('Antall uleste kunne ikke oppdateres.')).toBeVisible();
    await expect(inbox.getByText('Ingen varsler ennå')).toHaveCount(0);
    const settings = page.getByRole('complementary', { name: 'Varselinnstillinger' });
    await expect(settings.getByText('Kunne ikke bekrefte innstillingene.')).toBeVisible();
    failList = false;
    failPrefs = false;
    countMissing = false;
    await inbox.getByRole('button', { name: 'Prøv igjen' }).click();
    await settings.getByRole('button', { name: 'Prøv igjen' }).click();
    await expect(inbox.getByText('Syntetisk driftsfeil')).toBeVisible();
    await expect(inbox.getByText('Feil', { exact: true })).toBeVisible();
    await expect(inbox.getByRole('button', { name: 'Åpne', exact: true })).toHaveCount(1);
    await expect(inbox.getByText('Lesestatus deles med administratorteamet.')).toBeVisible();
    const bell = page.getByRole('button', { name: 'Admin-varsler, 2 uleste' });
    // The bell also polls independently; focus refresh retrieves the corrected count.
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await bell.click();
    const panel = page.getByRole('dialog', { name: 'Admin-varsler' });
    await expect(panel.getByText('Syntetisk driftsfeil')).toBeVisible();
    await expect(panel.getByRole('link', { name: 'Alle varsler og innstillinger' })).toHaveAttribute('href', '/dashboard/admin/varsler');
    await page.keyboard.press('Escape');
    await expect(panel).not.toBeVisible();
    await expect(bell).toBeFocused();
    await inbox.getByRole('button', { name: 'Marker lest: Syntetisk driftsfeil' }).click();
    await expect(inbox.getByRole('alert')).toHaveText('Endringen ble ikke bekreftet. Prøv igjen.');
    await expect(inbox.getByRole('button', { name: 'Marker lest: Syntetisk driftsfeil' })).toBeVisible();
    await inbox.getByRole('button', { name: 'Marker alle som lest' }).click();
    await expect(inbox.getByRole('button', { name: 'Marker lest: Syntetisk driftsfeil' })).toBeVisible();
    failMark = false;
    await inbox.getByRole('button', { name: 'Marker lest: Syntetisk driftsfeil' }).click();
    await expect(page.getByRole('button', { name: 'Admin-varsler, 1 ulest' })).toBeVisible();
    await inbox.getByRole('button', { name: 'Uleste (1)' }).click();
    await expect(inbox.getByText('Syntetisk driftsfeil')).toHaveCount(0);
    await expect(inbox.getByText('Syntetisk blogg')).toBeVisible();
    await inbox.getByRole('button', { name: 'Marker alle som lest' }).click();
    await expect(inbox.getByText('Ingen uleste varsler')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Admin-varsler', exact: true })).toBeVisible();
    await settings.getByText('Blogg', { exact: true }).click();
    await expect(settings.getByRole('checkbox', { name: 'Blogg' })).not.toBeChecked();
    await expect(settings.getByText('Innstillinger lagret.')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(unexpected).toBe(0);
    await context.close();
  });
}
