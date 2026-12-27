import { test, expect } from '@playwright/test';

const OFFLINE_HEADING = 'Du er uten nett';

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

    const blocked = [/^\/api\//, /^\/auth\//, /^\/dashboard\/min-side/, /^\/_next\/data\//];
    const htmlLike = cached.filter(
      (p) =>
        !p.startsWith('/_next/static/') &&
        !p.startsWith('/icon-') &&
        p !== '/offline.html' &&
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