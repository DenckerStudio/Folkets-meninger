/* Playwright fixture `use` callbacks are not React hooks. */
/* eslint-disable react-hooks/rules-of-hooks */
import { test as base, expect } from '@playwright/test';
import { _android as android, type AndroidDevice, type Page } from 'playwright';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { FM_MOBILE_BASE_URL, MOBILE_READONLY_ROUTES } from './fm-production-routes';
import { assertRouteLoadedOnPage } from './production-page-checks';

const ARTIFACT_DIR = path.join('e2e', 'mobile', 'artifacts', 'android');

type AndroidFixtures = {
  androidDevice: AndroidDevice;
  page: Page;
};

const test = base.extend<AndroidFixtures>({
  androidDevice: async ({}, use) => {
    const devices = await android.devices();
    expect(devices.length, 'no Android device/emulator connected via adb').toBeGreaterThan(0);
    const device = devices[0]!;
    await device.shell('am force-stop com.android.chrome');
    await use(device);
    await device.close();
  },
  page: async ({ androidDevice }, use) => {
    const context = await androidDevice.launchBrowser({ baseURL: FM_MOBILE_BASE_URL });
    const page = await context.newPage();
    await use(page);
    await context.close();
  },
});

test.describe('Folkets Meninger — Android Chrome (emulator)', () => {
  test.beforeAll(() => {
    fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  });

  for (const route of MOBILE_READONLY_ROUTES) {
    test(`loads ${route.path}`, async ({ page, androidDevice }) => {
      await assertRouteLoadedOnPage(page, route);
      await androidDevice.screenshot({ path: path.join(ARTIFACT_DIR, `${route.id}.png`) });
    });
  }
});