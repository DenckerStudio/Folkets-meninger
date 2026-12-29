/**
 * Skjermbilder mot kjørende prod-server (`npm run build` + `npm run start` fra repo-roten).
 * Validerer at CSS og API-mock er på plass før lagring.
 */
import { chromium, devices } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const outArg = process.argv[2] ?? 'review-round4';
const outDir = `/opt/cursor/artifacts/${outArg}`;
const baseUrl = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3000';
const PREF_KEY = 'folkets:app:preferences';

const { buildSupportPoolE2eFixturePool } = await import(
  pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), '../e2e/fixtures/support-pool-fixture.ts')).href
);

function screenshotPoolPayload() {
  const pool = buildSupportPoolE2eFixturePool();
  return { pool, body: JSON.stringify({ pool }) };
}

const { pool: screenshotPool, body: screenshotSupportPoolBody } = screenshotPoolPayload();
const expectedStartFragment = new Intl.DateTimeFormat('nb-NO', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Oslo',
}).format(new Date(screenshotPool.period_start));

console.log('screenshot support-pool period_start:', screenshotPool.period_start);
console.log('expected start label fragment:', expectedStartFragment);

const allShots = [
  { name: 'stott-mobile-light', path: '/stott', ...devices['iPhone 13'], theme: 'light' },
  { name: 'stott-mobile-dark', path: '/stott', ...devices['iPhone 13'], theme: 'dark' },
  {
    name: 'stott-desktop-light',
    path: '/stott',
    viewport: { width: 1280, height: 900 },
    theme: 'light',
  },
  {
    name: 'stott-desktop-dark',
    path: '/stott',
    viewport: { width: 1280, height: 900 },
    theme: 'dark',
  },
  {
    name: 'personvern-mobile-dark',
    path: '/personvern',
    ...devices['iPhone 13'],
    theme: 'dark',
  },
  {
    name: 'personvern-desktop-dark',
    path: '/personvern',
    viewport: { width: 1280, height: 900 },
    theme: 'dark',
  },
  {
    name: 'mobile-menu-dark-personvern',
    path: '/personvern',
    ...devices['iPhone 13'],
    theme: 'dark',
    openMobileMenu: true,
  },
  { name: 'faq-mobile-light', path: '/faq', ...devices['iPhone 13'], theme: 'light' },
  {
    name: 'faq-desktop-light',
    path: '/faq',
    viewport: { width: 1280, height: 900 },
    theme: 'light',
  },
  { name: 'faq-mobile-dark', path: '/faq', ...devices['iPhone 13'], theme: 'dark', assertFaqCards: true },
  {
    name: 'faq-desktop-dark',
    path: '/faq',
    viewport: { width: 1280, height: 900 },
    theme: 'dark',
    assertFaqCards: true,
  },
  { name: 'om-oss-mobile-dark', path: '/om-oss', ...devices['iPhone 13'], theme: 'dark' },
  {
    name: 'om-oss-desktop-dark',
    path: '/om-oss',
    viewport: { width: 1280, height: 900 },
    theme: 'dark',
  },
];

const captureSet = process.env.CAPTURE_SET ?? 'all';
const shots =
  captureSet === 'faq-om'
    ? allShots.filter((shot) => shot.path === '/faq' || shot.path === '/om-oss')
    : captureSet === 'trust-stott'
      ? allShots.filter((shot) => ['/stott', '/personvern'].includes(shot.path) || shot.openMobileMenu)
      : allShots;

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

async function assertStylesLoaded(page) {
  await page.waitForFunction(
    () => {
      const header = document.querySelector('header[data-site-chrome]');
      if (!header) return false;
      const nav = header.querySelector('nav');
      if (!nav) return false;
      const display = window.getComputedStyle(nav).display;
      return display === 'flex' || display === '-webkit-flex';
    },
    undefined,
    { timeout: 30_000 },
  );

  const sheetOk = await page.evaluate(async () => {
    const href = document.querySelector('link[rel="stylesheet"]')?.getAttribute('href');
    if (!href) return false;
    try {
      const res = await fetch(href, { cache: 'no-store' });
      return res.ok && (await res.text()).includes('@');
    } catch {
      return false;
    }
  });
  if (!sheetOk) {
    throw new Error('CSS stylesheet failed to load — restart prod server after `npm run build`');
  }
}

async function assertFaqCardsThemed(page) {
  await page.getByRole('heading', { name: /Spørsmål vi ofte får/i }).waitFor({ timeout: 30_000 });
  const faqCard = await page.evaluate(() => {
    const toggle = document.querySelector('button[id^="faq-"]');
    const card = toggle?.parentElement;
    if (!card) return { ok: false, reason: 'missing-faq-card' };
    const { backgroundColor } = window.getComputedStyle(card);
    const isDark = document.documentElement.classList.contains('dark');
    if (!isDark) return { ok: true, backgroundColor, isDark };
    if (backgroundColor === 'rgb(255, 255, 255)') {
      return { ok: false, reason: 'white-card', backgroundColor, isDark };
    }
    const oklabL = backgroundColor.match(/oklab\(([0-9.]+)/);
    if (oklabL) {
      return {
        ok: Number(oklabL[1]) < 0.55,
        backgroundColor,
        isDark,
        lightness: Number(oklabL[1]),
      };
    }
    const oklchL = backgroundColor.match(/oklch\(([0-9.]+)/);
    if (oklchL) {
      return {
        ok: Number(oklchL[1]) < 0.55,
        backgroundColor,
        isDark,
        lightness: Number(oklchL[1]),
      };
    }
    return { ok: true, backgroundColor, isDark };
  });
  if (!faqCard.ok) {
    throw new Error(`FAQ cards still look like light blocks in dark mode: ${JSON.stringify(faqCard)}`);
  }
}

async function assertStottGoal(page) {
  await page.getByRole('heading', { name: /Oppgradering av sikkerhet/i }).waitFor({ timeout: 30_000 });
  const bodyText = await page.locator('main').innerText();
  if (!bodyText.includes('Innsamlingen starter')) {
    throw new Error('Expected pre-start copy on /stott');
  }
  if (bodyText.includes('1. januar 2027')) {
    throw new Error('Stale pool date (1. januar 2027) — API mock not applied; got live test data');
  }
  if (!bodyText.includes(expectedStartFragment)) {
    throw new Error(
      `Expected mocked start date "${expectedStartFragment}" in main copy; got: ${bodyText.slice(0, 500)}`,
    );
  }
}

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

  await context.route('**/api/stemme-plus/support-pool', (route) => {
    route.fulfill({ contentType: 'application/json', body: screenshotSupportPoolBody });
  });

  await context.addInitScript(themeInitScript, { storageKey: PREF_KEY, mode: shot.theme });
  const page = await context.newPage();
  page.setDefaultTimeout(120_000);

  await page.goto(`${baseUrl}${shot.path}`, { waitUntil: 'networkidle', timeout: 120_000 });
  await applyTheme(page, PREF_KEY, shot.theme);
  await page.waitForFunction(
    (expectDark) => document.documentElement.classList.contains('dark') === expectDark,
    shot.theme === 'dark',
    { timeout: 15_000 },
  );
  await assertStylesLoaded(page);

  if (shot.path === '/stott') {
    await assertStottGoal(page);
  }

  if (shot.assertFaqCards) {
    await assertFaqCardsThemed(page);
  }

  if (shot.openMobileMenu) {
    await page.getByRole('button', { name: 'Åpne meny' }).click();
    await page.getByRole('dialog', { name: 'Mobilmeny' }).waitFor({ state: 'visible' });
  }

  await page.waitForTimeout(300);
  const outPath = join(outDir, `${shot.name}.png`);
  await page.screenshot({ path: outPath, fullPage: !shot.openMobileMenu });
  await context.close();
  console.log('wrote', outPath);
}

await browser.close();

const metaPath = join(outDir, 'capture-meta.json');
await mkdir(outDir, { recursive: true });
await writeFile(
  metaPath,
  JSON.stringify(
    {
      baseUrl,
      period_start: screenshotPool.period_start,
      expectedStartLabel: expectedStartFragment,
      capturedAt: new Date().toISOString(),
    },
    null,
    2,
  ),
);
console.log('wrote', metaPath);