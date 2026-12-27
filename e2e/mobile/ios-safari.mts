import fs from 'node:fs';
import path from 'node:path';
import { remote, type Browser } from 'webdriverio';
import {
  FM_MOBILE_BASE_URL,
  HOME_NARROW_WIDTH_PX,
  MOBILE_READONLY_ROUTES,
  type MobileReadonlyRoute,
} from './fm-production-routes';

const ARTIFACT_DIR = path.join('e2e', 'mobile', 'artifacts', 'ios');
const LOG_PATH = path.join(ARTIFACT_DIR, 'ios-safari.log');

function log(line: string): void {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  fs.appendFileSync(LOG_PATH, `${line}\n`);
  console.log(line);
}

async function assertHeading(driver: Browser, route: MobileReadonlyRoute): Promise<void> {
  if (route.id === 'home') {
    const h1 = await driver.$('h1');
    await h1.waitForExist({ timeout: 60_000 });
    const text = (await h1.getText()).trim();
    const matches =
      /Aktuelt på Stortinget nå/i.test(text) ||
      /Folkets Meninger/i.test(text) ||
      /Slik fungerer det/i.test(text);
    if (!matches) {
      throw new Error(`home heading mismatch: "${text}"`);
    }
    return;
  }

  const name = typeof route.heading === 'string' ? route.heading : route.heading.source;
  const heading = await driver.$(`h1*=${name}`);
  await heading.waitForDisplayed({ timeout: 60_000 });
}

async function runRoute(driver: Browser, route: MobileReadonlyRoute): Promise<void> {
  const url = `${FM_MOBILE_BASE_URL}${route.path}`;
  log(`navigate ${url}`);
  await driver.url(url);

  const title = await driver.getTitle();
  if (!title || /error|404|500/i.test(title)) {
    throw new Error(`suspicious document title for ${route.path}: "${title}"`);
  }

  await assertHeading(driver, route);

  if (route.id === 'home') {
    const width = await driver.execute(() => document.documentElement.clientWidth);
    if (typeof width === 'number' && width <= HOME_NARROW_WIDTH_PX) {
      log(
        `mobile-known-issue: homepage clientWidth=${width}px (pre-existing ~${HOME_NARROW_WIDTH_PX}px layout; not a workflow failure)`,
      );
    }
  }

  const screenshotPath = path.join(ARTIFACT_DIR, `${route.id}.png`);
  await driver.saveScreenshot(screenshotPath);
  log(`screenshot ${screenshotPath}`);
}

async function main(): Promise<void> {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  fs.writeFileSync(LOG_PATH, '');

  const capabilities: WebdriverIO.Capabilities = {
    browserName: 'Safari',
    platformName: 'iOS',
    'appium:automationName': 'XCUITest',
    'appium:deviceName': process.env.IOS_DEVICE_NAME || 'iPhone 16',
    'appium:platformVersion': process.env.IOS_PLATFORM_VERSION,
    'appium:udid': process.env.IOS_DEVICE_UDID,
    'appium:newCommandTimeout': 240,
    'appium:wdaLaunchTimeout': 300_000,
  };

  if (!capabilities['appium:platformVersion']) {
    delete capabilities['appium:platformVersion'];
  }
  if (!capabilities['appium:udid']) {
    delete capabilities['appium:udid'];
  }

  log(`appium capabilities: ${JSON.stringify(capabilities)}`);

  const driver = await remote({
    hostname: '127.0.0.1',
    port: Number(process.env.APPIUM_PORT || 4723),
    path: '/',
    logLevel: 'warn',
    capabilities,
  });

  try {
    for (const route of MOBILE_READONLY_ROUTES) {
      await runRoute(driver, route);
    }
    log('ios-safari: all routes passed');
  } finally {
    await driver.deleteSession();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.stack ?? error.message : String(error);
  log(`ios-safari: FAILED\n${message}`);
  process.exitCode = 1;
});