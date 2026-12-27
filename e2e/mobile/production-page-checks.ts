import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import type { MobileReadonlyRoute } from './fm-production-routes';
import { FM_MOBILE_BASE_URL, HOME_NARROW_WIDTH_PX } from './fm-production-routes';

export function routeUrl(route: MobileReadonlyRoute): string {
  return `${FM_MOBILE_BASE_URL}${route.path}`;
}

export async function assertRouteLoadedOnPage(page: Page, route: MobileReadonlyRoute): Promise<void> {
  const url = routeUrl(route);
  const response = await page.goto(url, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  expect(response, `missing navigation response for ${route.path}`).not.toBeNull();
  const status = response!.status();
  expect(status, `HTTP ${status} for ${route.path}`).toBeLessThan(500);

  const heading = page.getByRole('heading', typeof route.heading === 'string' ? { name: route.heading } : { name: route.heading }).first();
  await expect(heading, `heading for ${route.path}`).toBeVisible({ timeout: 60_000 });

  if (route.id === 'home') {
    const width = await page.evaluate(() => document.documentElement.clientWidth);
    if (width <= HOME_NARROW_WIDTH_PX) {
      console.log(
        `mobile-known-issue: homepage clientWidth=${width}px (pre-existing ~${HOME_NARROW_WIDTH_PX}px layout on narrow viewports; not a workflow failure)`,
      );
    }
  }
}

export async function screenshotRoute(page: Page, route: MobileReadonlyRoute, filePath: string): Promise<void> {
  await page.screenshot({ path: filePath, fullPage: true });
}