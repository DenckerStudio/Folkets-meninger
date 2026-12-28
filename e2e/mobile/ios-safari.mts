import fs from 'node:fs';
import path from 'node:path';
import { remote, type Browser } from 'webdriverio';
import {
  FM_MOBILE_BASE_URL,
  HOME_NARROW_WIDTH_PX,
  MOBILE_READONLY_ROUTES,
  type MobileReadonlyRoute,
} from './fm-production-routes';
import {
  AVSTEMNINGER_LOADING_LABEL,
  AVSTEMNINGER_OPEN_EMPTY_DESCRIPTION,
  AVSTEMNINGER_OPEN_EMPTY_TITLE,
  AVSTEMNINGER_OPEN_SECTION_HEADING,
  AVSTEMNINGER_OPEN_SECTION_SELECTOR,
  AVSTEMNINGER_PAGE_EMPTY_TITLE,
  POLL_LIST_ITEM_SELECTOR,
  SAK_DETAIL_LINK_SUBSTRING,
  SAK_LIST_COUNT_RE,
  SAK_LOADING_EMPTY_COPY,
} from './route-content-expectations';

const ARTIFACT_DIR = path.join('e2e', 'mobile', 'artifacts', 'ios');
const LOG_PATH = path.join(ARTIFACT_DIR, 'ios-safari.log');

function log(line: string): void {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  fs.appendFileSync(LOG_PATH, `${line}\n`);
  console.log(line);
}

function assertHttpSuccess(status: number, routePath: string): void {
  if (status < 200 || status >= 400) {
    throw new Error(`HTTP ${status} for ${routePath}`);
  }
}

async function fetchPageStatus(driver: Browser, url: string): Promise<number> {
  const status = await driver.execute(
    async (targetUrl: string) => {
      const res = await fetch(targetUrl, { method: 'GET', credentials: 'omit', redirect: 'follow' });
      return res.status;
    },
    url,
  );
  if (typeof status !== 'number') {
    throw new Error(`could not read HTTP status for ${url}`);
  }
  return status;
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

async function assertSakerHasCases(driver: Browser): Promise<void> {
  const empty = await driver.$(`*=${SAK_LOADING_EMPTY_COPY}`);
  if (await empty.isExisting()) {
    throw new Error('saker: list still empty or loading (Stortinget data not ready)');
  }
  await driver.waitUntil(
    async () => {
      const source = await driver.getPageSource();
      return SAK_LIST_COUNT_RE.test(source);
    },
    { timeout: 120_000, timeoutMsg: 'saker: timed out waiting for loaded case count' },
  );
  const link = await driver.$(`a[href*="${SAK_DETAIL_LINK_SUBSTRING}"]`);
  await link.waitForDisplayed({ timeout: 60_000 });
}

async function assertAvstemningerLoaded(driver: Browser): Promise<void> {
  await driver.waitUntil(
    async () => {
      const loading = await driver.$(`[aria-label="${AVSTEMNINGER_LOADING_LABEL}"]`);
      return !(await loading.isExisting());
    },
    { timeout: 120_000, timeoutMsg: 'avstemninger: loading state did not finish' },
  );

  const source = await driver.getPageSource();
  if (source.includes(AVSTEMNINGER_PAGE_EMPTY_TITLE)) {
    return;
  }

  if (!source.includes(AVSTEMNINGER_OPEN_SECTION_HEADING)) {
    throw new Error('avstemninger: missing “Åpne nå” section after load');
  }

  const openSection = await driver.$(AVSTEMNINGER_OPEN_SECTION_SELECTOR);
  await openSection.waitForDisplayed({ timeout: 60_000 });

  const pollCard = await openSection.$(POLL_LIST_ITEM_SELECTOR);
  if (await pollCard.isExisting()) {
    await pollCard.waitForDisplayed({ timeout: 90_000 });
    return;
  }

  const sectionEmpty = await openSection.$(`*=${AVSTEMNINGER_OPEN_EMPTY_TITLE}`);
  await sectionEmpty.waitForDisplayed({ timeout: 60_000 });
  const desc = await driver.$(`*=${AVSTEMNINGER_OPEN_EMPTY_DESCRIPTION}`);
  await desc.waitForDisplayed({ timeout: 30_000 });
}

async function runRoute(driver: Browser, route: MobileReadonlyRoute): Promise<void> {
  const url = `${FM_MOBILE_BASE_URL}${route.path}`;
  log(`navigate ${url}`);
  assertHttpSuccess(await fetchPageStatus(driver, url), route.path);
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

  if (route.id === 'saker') {
    await assertSakerHasCases(driver);
  }

  if (route.id === 'avstemninger') {
    await assertAvstemningerLoaded(driver);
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
    'appium:wdaLaunchTimeout': 600_000,
    'appium:usePrebuiltWDA': true,
    'appium:wdaStartupRetries': 4,
    'appium:wdaStartupRetryInterval': 20_000,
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
    connectionRetryTimeout: 600_000,
    connectionRetryCount: 2,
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