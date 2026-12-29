import { chromium, devices } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const outArg = process.argv[2] ?? 'after';
const outDir = `/opt/cursor/artifacts/${outArg}`;
const baseUrl = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3000';
const PREF_KEY = 'folkets:app:preferences';

function buildScreenshotSupportPoolBody() {
  const start = new Date();
  start.setUTCDate(start.getUTCDate() + 90);
  start.setUTCHours(0, 0, 0, 0);
  return JSON.stringify({
    pool: {
      goal_id: 'screenshot-fixture-support-goal',
      title: 'Oppgradering av sikkerhet & driftskostnader',
      description: null,
      target_amount_nok: 5000,
      period_start: start.toISOString(),
      period_end: null,
      raised_nok: 0,
      percent: 0,
      remaining_nok: 5000,
    },
  });
}

const shots = [
  { name: 'stott-mobile-light', path: '/stott', ...devices['iPhone 13'], theme: 'light' },
  { name: 'stott-mobile-dark', path: '/stott', ...devices['iPhone 13'], theme: 'dark' },
  { name: 'stott-desktop-light', path: '/stott', viewport: { width: 1280, height: 900 }, theme: 'light' },
  { name: 'stott-desktop-dark', path: '/stott', viewport: { width: 1280, height: 900 }, theme: 'dark' },
  {
    name: 'personvern-mobile-light',
    path: '/personvern',
    ...devices['iPhone 13'],
    theme: 'light',
  },
  {
    name: 'personvern-mobile-dark',
    path: '/personvern',
    ...devices['iPhone 13'],
    theme: 'dark',
  },
  {
    name: 'personvern-desktop-light',
    path: '/personvern',
    viewport: { width: 1280, height: 900 },
    theme: 'light',
  },
  {
    name: 'personvern-desktop-dark',
    path: '/personvern',
    viewport: { width: 1280, height: 900 },
    theme: 'dark',
  },
];

function themeInitScript({ storageKey, mode }) {
  const isDark = mode === 'dark';
  localStorage.setItem(
    storageKey,
    JSON.stringify({ theme: mode, motion: 'system', sakTooltips: true }),
  );
  document.documentElement.classList.toggle('dark', isDark);
  document.documentElement.dataset.theme = mode;
}

async function applyTheme(page, storageKey, mode) {
  await page.evaluate(
    ({ storageKey: key, mode: nextMode }) => {
      localStorage.setItem(
        key,
        JSON.stringify({ theme: nextMode, motion: 'system', sakTooltips: true }),
      );
      const isDark = nextMode === 'dark';
      document.documentElement.classList.toggle('dark', isDark);
      document.documentElement.dataset.theme = nextMode;
    },
    { storageKey, mode },
  );
}

const screenshotSupportPoolBody = buildScreenshotSupportPoolBody();

await mkdir(outDir, { recursive: true });

const browser = await chromium.launch();
for (const shot of shots) {
  const context = await browser.newContext({
    viewport: shot.viewport,
    userAgent: shot.userAgent,
    deviceScaleFactor: shot.deviceScaleFactor,
    isMobile: shot.isMobile,
    hasTouch: shot.hasTouch,
    colorScheme: shot.theme,
  });
  await context.addInitScript(themeInitScript, { storageKey: PREF_KEY, mode: shot.theme });
  const page = await context.newPage();
  page.setDefaultTimeout(120_000);
  if (shot.path === '/stott') {
    await page.route('**/api/stemme-plus/support-pool', (route) => {
      route.fulfill({ contentType: 'application/json', body: screenshotSupportPoolBody });
    });
  }
  await page.goto(`${baseUrl}${shot.path}`, { waitUntil: 'networkidle', timeout: 120_000 });
  await applyTheme(page, PREF_KEY, shot.theme);
  await page.waitForTimeout(350);
  if (shot.path === '/stott') {
    await page
      .getByRole('heading', { name: /Oppgradering av sikkerhet/i })
      .waitFor({ timeout: 30_000 });
  }
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(outDir, `${shot.name}.png`), fullPage: true });
  await context.close();
  console.log('wrote', join(outDir, `${shot.name}.png`));
}
await browser.close();