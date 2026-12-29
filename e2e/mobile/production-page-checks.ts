import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import type { MobileReadonlyRoute } from './fm-production-routes';
import { FM_MOBILE_BASE_URL, HOME_NARROW_WIDTH_PX } from './fm-production-routes';
import {
  AVSTEMNINGER_LOADING_LABEL,
  AVSTEMNINGER_OPEN_EMPTY_DESCRIPTION,
  AVSTEMNINGER_OPEN_EMPTY_TITLE,
  AVSTEMNINGER_OPEN_SECTION_SELECTOR,
  AVSTEMNINGER_PAGE_EMPTY_TITLE,
  POLL_LIST_ITEM_SELECTOR,
  SAK_DETAIL_LINK_SUBSTRING,
  SAK_LIST_COUNT_RE,
  SAK_LOADING_EMPTY_COPY,
} from './route-content-expectations';

export function routeUrl(route: MobileReadonlyRoute): string {
  return `${FM_MOBILE_BASE_URL}${route.path}`;
}

export function assertHttpSuccess(status: number, path: string): void {
  expect(status, `HTTP ${status} for ${path}`).toBeGreaterThanOrEqual(200);
  expect(status, `HTTP ${status} for ${path}`).toBeLessThan(400);
}

async function expectSakerListPopulated(page: Page): Promise<void> {
  await expect(page.getByText(SAK_LIST_COUNT_RE)).toBeVisible({ timeout: 90_000 });
  await expect(page.locator(`a[href*="${SAK_DETAIL_LINK_SUBSTRING}"]`).first()).toBeVisible({
    timeout: 60_000,
  });
}

export async function assertSakerHasCases(page: Page): Promise<void> {
  const waitForCases = async (): Promise<void> => {
    await expect(async () => {
      const loadingCopy = page.getByText(SAK_LOADING_EMPTY_COPY, { exact: true });
      if (await loadingCopy.isVisible()) {
        throw new Error('saker: still on Stortinget loading empty state');
      }
      await expectSakerListPopulated(page);
    }).toPass({ timeout: 120_000 });
  };

  try {
    await waitForCases();
  } catch {
    await page.reload({ waitUntil: 'load', timeout: 120_000 });
    await waitForCases();
  }
}

export async function assertAvstemningerLoaded(page: Page): Promise<void> {
  await expect(page.getByLabel(AVSTEMNINGER_LOADING_LABEL)).toHaveCount(0, { timeout: 120_000 });

  const pageEmpty = page.getByText(AVSTEMNINGER_PAGE_EMPTY_TITLE, { exact: true });
  const openSection = page.locator(AVSTEMNINGER_OPEN_SECTION_SELECTOR);
  await expect(pageEmpty.or(openSection)).toBeVisible({ timeout: 120_000 });

  if (await pageEmpty.isVisible()) {
    return;
  }

  const openPolls = openSection.locator(POLL_LIST_ITEM_SELECTOR);
  if ((await openPolls.count()) > 0) {
    const pollCard = openPolls.first();
    await pollCard.scrollIntoViewIfNeeded();
    await expect(pollCard).toBeVisible({ timeout: 90_000 });
    return;
  }

  await expect(openSection.getByText(AVSTEMNINGER_OPEN_EMPTY_TITLE, { exact: true })).toBeVisible({
    timeout: 60_000,
  });
  await expect(
    openSection.getByText(AVSTEMNINGER_OPEN_EMPTY_DESCRIPTION, { exact: true }),
  ).toBeVisible();
}

export async function assertRouteLoadedOnPage(page: Page, route: MobileReadonlyRoute): Promise<void> {
  const url = routeUrl(route);
  const response = await page.goto(url, {
    waitUntil: 'load',
    timeout: 120_000,
  });
  expect(response, `missing navigation response for ${route.path}`).not.toBeNull();
  assertHttpSuccess(response!.status(), route.path);

  const heading = page
    .getByRole('heading', typeof route.heading === 'string' ? { name: route.heading } : { name: route.heading })
    .first();
  await expect(heading, `heading for ${route.path}`).toBeVisible({ timeout: 60_000 });

  if (route.id === 'home') {
    const width = await page.evaluate(() => document.documentElement.clientWidth);
    if (width <= HOME_NARROW_WIDTH_PX) {
      console.log(
        `mobile-known-issue: homepage clientWidth=${width}px (pre-existing ~${HOME_NARROW_WIDTH_PX}px layout on narrow viewports; not a workflow failure)`,
      );
    }
  }

  if (route.id === 'saker') {
    await assertSakerHasCases(page);
  }

  if (route.id === 'avstemninger') {
    await assertAvstemningerLoaded(page);
  }
}