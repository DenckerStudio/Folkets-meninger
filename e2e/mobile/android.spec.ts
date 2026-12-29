/* Playwright fixture `use` callbacks are not React hooks. */
/* eslint-disable react-hooks/rules-of-hooks */
import { test as base, expect } from '@playwright/test';
import { _android as android, type AndroidDevice } from 'playwright';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  dismissChromeNotificationPrompt,
  prepareAndroidChrome,
} from './android-chrome-helpers';
import { FM_MOBILE_BASE_URL, MOBILE_READONLY_ROUTES } from './fm-production-routes';
import { assertRouteLoadedOnPage } from './production-page-checks';

const ARTIFACT_DIR = path.join('e2e', 'mobile', 'artifacts', 'android');

type AndroidFixtures = {
  androidDevice: AndroidDevice;
};

const test = base.extend<AndroidFixtures>({
  androidDevice: async ({}, use) => {
    const devices = await android.devices();
    expect(devices.length, 'no Android device/emulator connected via adb').toBeGreaterThan(0);
    const device = devices[0]!;
    await prepareAndroidChrome(device);
    await use(device);
    await device.close();
  },
});

test.describe('Folkets Meninger — Android Chrome (emulator)', () => {
  test.beforeAll(() => {
    fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  });

  test('read-only production smoke (/, saker, avstemninger)', async ({ androidDevice }) => {
    const context = await androidDevice.launchBrowser({ baseURL: FM_MOBILE_BASE_URL });
    const page = await context.newPage();

    try {
      for (const route of MOBILE_READONLY_ROUTES) {
        await assertRouteLoadedOnPage(page, route);
        await dismissChromeNotificationPrompt(page);
        await page.screenshot({ path: path.join(ARTIFACT_DIR, `${route.id}.png`), fullPage: false });
      }
    } finally {
      await context.close();
    }
  });
});