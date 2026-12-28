import { test, expect } from '@playwright/test';
import {
  OFFLINE_SAK_ALLOWED_KEYS,
  OFFLINE_SAK_DB_NAME,
  OFFLINE_SAK_MAX_RECENTS,
  OFFLINE_SAK_OBJECT_STORE,
} from '../lib/pwa/offline-sak-records';

const OFFLINE_HEADING = 'Du er uten nett';
const FIXTURE_SAK_ID = '200329';

type SwReadyState = 'unsupported' | 'pending' | 'ok';

async function readServiceWorkerReadyState(
  page: import('@playwright/test').Page,
): Promise<SwReadyState> {
  return page.evaluate(async (): Promise<SwReadyState> => {
    if (!('serviceWorker' in navigator)) return 'unsupported';
    await navigator.serviceWorker.ready;
    const reg = await navigator.serviceWorker.getRegistration('/');
    if (!reg?.active || !navigator.serviceWorker.controller) return 'pending';
    const cacheNames = await caches.keys();
    for (const name of cacheNames) {
      if (!name.startsWith('fm-offline-')) continue;
      const cache = await caches.open(name);
      if (await cache.match('/offline.html')) return 'ok';
    }
    return 'pending';
  });
}

async function waitForServiceWorkerReady(page: import('@playwright/test').Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const initial = await readServiceWorkerReadyState(page);
    if (initial === 'unsupported') {
      throw new Error('Service worker er ikke støttet i denne nettleseren');
    }
    try {
      await expect.poll(() => readServiceWorkerReadyState(page), { timeout: 20_000 }).toBe('ok');
      return;
    } catch (error) {
      if (attempt === 1) throw error;
      await page.reload({ waitUntil: 'domcontentloaded' });
    }
  }
}

/** Full document navigation while offline; avoid Playwright `goto` (waits on Chrome error documents). */
async function navigateOffline(page: import('@playwright/test').Page, path: string) {
  await page.evaluate((target) => {
    window.location.assign(target);
  }, path);
}

type OfflineSakStoredRow = Record<string, unknown>;

async function readOfflineSakRecords(
  page: import('@playwright/test').Page,
): Promise<OfflineSakStoredRow[]> {
  return page.evaluate(
    async ({ dbName, storeName }) => {
      const open = () =>
        new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open(dbName, 1);
          request.onerror = () => reject(request.error ?? new Error('idb_open_failed'));
          request.onsuccess = () => resolve(request.result);
        });
      const db = await open();
      const rows = await new Promise<unknown[]>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onerror = () => reject(req.error ?? new Error('idb_read_failed'));
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      });
      db.close();
      return rows as OfflineSakStoredRow[];
    },
    { dbName: OFFLINE_SAK_DB_NAME, storeName: OFFLINE_SAK_OBJECT_STORE },
  );
}

async function seedOfflineSakRecords(
  page: import('@playwright/test').Page,
  records: OfflineSakStoredRow[],
): Promise<void> {
  await page.evaluate(
    async ({ dbName, storeName, payload }) => {
      const open = () =>
        new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open(dbName, 1);
          request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(storeName)) {
              const store = db.createObjectStore(storeName, { keyPath: 'id' });
              store.createIndex('openedAt', 'openedAt', { unique: false });
            }
          };
          request.onerror = () => reject(request.error ?? new Error('idb_open_failed'));
          request.onsuccess = () => resolve(request.result);
        });
      const db = await open();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        store.clear();
        for (const row of payload) {
          store.put(row);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('idb_write_failed'));
      });
      db.close();
    },
    { dbName: OFFLINE_SAK_DB_NAME, storeName: OFFLINE_SAK_OBJECT_STORE, payload: records },
  );
}

async function listCachedUrls(page: import('@playwright/test').Page): Promise<string[]> {
  return page.evaluate(async () => {
    const urls: string[] = [];
    const names = await caches.keys();
    for (const name of names) {
      if (!name.startsWith('fm-offline-')) continue;
      const cache = await caches.open(name);
      const keys = await cache.keys();
      for (const req of keys) {
        urls.push(new URL(req.url).pathname);
      }
    }
    return urls;
  });
}

test.describe('PWA offline shell', () => {
  test('service worker registers on production build', async ({ page }) => {
    await waitForServiceWorkerReady(page);
    const { scope, origin } = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration('/');
      return { scope: reg?.scope ?? null, origin: window.location.origin };
    });
    expect(scope).toBe(`${origin}/`);
  });

  test('online navigation loads and recovers after offline', async ({ page, context }) => {
    await waitForServiceWorkerReady(page);
    await page.goto('/om-oss');
    await expect(page.getByRole('heading', { name: 'Om Folkets Meninger', level: 1 })).toBeVisible();

    await context.setOffline(true);
    await navigateOffline(page, '/faq');
    await expect(page.getByRole('heading', { name: OFFLINE_HEADING, level: 1 })).toBeVisible({
      timeout: 15_000,
    });

    await context.setOffline(false);
    await page.getByRole('button', { name: 'Prøv igjen' }).click();
    await expect(page.getByRole('heading', { name: 'Spørsmål vi ofte får', level: 1 })).toBeVisible({
      timeout: 30_000,
    });
  });

  test('sensitive navigations show offline page when offline', async ({ page, context }) => {
    await waitForServiceWorkerReady(page);
    await page.goto('/om-oss', { waitUntil: 'domcontentloaded' });
    await context.setOffline(true);
    await navigateOffline(page, '/dashboard/min-side');
    await expect(page.getByRole('heading', { name: OFFLINE_HEADING, level: 1 })).toBeVisible({
      timeout: 15_000,
    });
  });

  test('cache holds only public static assets', async ({ page }) => {
    test.setTimeout(60_000);
    await waitForServiceWorkerReady(page);
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');

    const cached = await listCachedUrls(page);
    expect(cached.length).toBeGreaterThan(0);
    expect(cached).toContain('/offline.html');
    expect(cached).toContain('/offline-shell.js');

    const blocked = [/^\/api\//, /^\/auth\//, /^\/dashboard\/min-side/, /^\/_next\/data\//];
    const htmlLike = cached.filter(
      (p) =>
        !p.startsWith('/_next/static/') &&
        !p.startsWith('/icon-') &&
        p !== '/offline.html' &&
        p !== '/offline-shell.js' &&
        p !== '/favicon.ico' &&
        p !== '/manifest.webmanifest' &&
        !p.endsWith('.woff2'),
    );
    expect(htmlLike).toEqual([]);

    for (const path of cached) {
      for (const pattern of blocked) {
        expect(path).not.toMatch(pattern);
      }
    }
  });
});

test.describe('PWA offline sak reading', () => {
  test('lagrer offentlig sak ved besøk og viser kun tillatte felt', async ({ page }) => {
    test.setTimeout(90_000);
    await waitForServiceWorkerReady(page);
    await page.goto(`/dashboard/sak/${FIXTURE_SAK_ID}`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#sak-tittel')).toBeVisible({ timeout: 30_000 });

    await expect
      .poll(async () => readOfflineSakRecords(page), { timeout: 25_000 })
      .toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: FIXTURE_SAK_ID,
            title: expect.any(String),
            content: expect.any(String),
            openedAt: expect.any(Number),
          }),
        ]),
      );

    const rows = await readOfflineSakRecords(page);
    const stored = rows.find((row) => row.id === FIXTURE_SAK_ID);
    expect(stored).toBeTruthy();
    for (const key of Object.keys(stored ?? {})) {
      expect(OFFLINE_SAK_ALLOWED_KEYS).toContain(key);
    }
    expect(Object.keys(stored ?? {}).sort()).toEqual([...OFFLINE_SAK_ALLOWED_KEYS].sort());
  });

  test('leser lagret sak og liste uten nett', async ({ page, context }) => {
    test.setTimeout(120_000);
    await waitForServiceWorkerReady(page);
    await page.goto(`/dashboard/sak/${FIXTURE_SAK_ID}`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#sak-tittel')).toBeVisible({ timeout: 30_000 });

    const onlineTitle = (await page.locator('#sak-tittel').innerText()).trim();
    await expect
      .poll(async () => readOfflineSakRecords(page), { timeout: 25_000 })
      .toEqual(
        expect.arrayContaining([expect.objectContaining({ id: FIXTURE_SAK_ID })]),
      );
    const stored = (await readOfflineSakRecords(page)).find((row) => row.id === FIXTURE_SAK_ID);
    expect(stored?.content).toBeTruthy();

    await context.setOffline(true);

    await navigateOffline(page, '/faq');
    await expect(page.getByRole('heading', { name: OFFLINE_HEADING, level: 1 })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole('heading', { name: 'Saker du nylig åpnet', level: 2 })).toBeVisible();
    await expect(page.getByRole('link', { name: onlineTitle })).toBeVisible();
    await page.screenshot({ path: '/opt/cursor/artifacts/pwa-offline-sak-list.png', fullPage: true });

    await navigateOffline(page, `/dashboard/sak/${FIXTURE_SAK_ID}`);
    await expect(page.locator('#offline-sak-title')).toHaveText(onlineTitle, { timeout: 15_000 });
    await expect(page.locator('#offline-sak-body')).toContainText(String(stored?.content).slice(0, 40));
    await page.screenshot({ path: '/opt/cursor/artifacts/pwa-offline-sak-opened.png', fullPage: true });

    await context.setOffline(false);
  });

  test('beholder maks 50 lagrede saker og prioriterer nyeste', async ({ page }) => {
    test.setTimeout(120_000);
    await waitForServiceWorkerReady(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const base = Array.from({ length: OFFLINE_SAK_MAX_RECENTS }, (_, index) => ({
      id: `fixture-${index}`,
      title: `Sak ${index}`,
      content: `Offentlig innhold ${index}`,
      openedAt: index,
    }));

    await seedOfflineSakRecords(page, base);

    await page.goto(`/dashboard/sak/${FIXTURE_SAK_ID}`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#sak-tittel')).toBeVisible({ timeout: 30_000 });

    await expect
      .poll(async () => readOfflineSakRecords(page), { timeout: 25_000 })
      .toEqual(
        expect.arrayContaining([expect.objectContaining({ id: FIXTURE_SAK_ID })]),
      );

    const rows = await readOfflineSakRecords(page);
    expect(rows.length).toBe(OFFLINE_SAK_MAX_RECENTS);
    expect(rows[0]?.id).toBe(FIXTURE_SAK_ID);
    expect(rows.some((row) => row.id === 'fixture-0')).toBe(false);
  });
});