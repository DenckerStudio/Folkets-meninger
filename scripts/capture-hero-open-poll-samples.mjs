/**
 * Playwright screenshots: hero åpen avstemning (før = prod, etter = lokal fixture).
 */
import { chromium, devices } from 'playwright';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const outDir = process.env.HERO_SCREENSHOT_DIR ?? '/opt/cursor/artifacts';
const devRoot = join(process.cwd(), 'app/dev/hero-open-poll-capture');
const localUrl = process.env.HERO_CAPTURE_URL ?? 'http://localhost:3000/dev/hero-open-poll-capture';
const prodUrl = 'https://www.folkets-meninger.no/';

const fixturePage = `import { HeroOpenPollCard } from '@/components/hero-open-poll-card';

export default function HeroOpenPollCapturePage() {
  const snapshot = {
    openCount: 1,
    nearestClosesAt: '2026-12-07T22:59:00.000Z',
    nearestDeadlineLabel: '7. desember kl. 23:59',
    publicVoteCount: null,
  };
  const heroPoll = {
    pollId: 'fixture-open-poll',
    title: 'Pensjonsalder og pensjonsreform',
    closesAt: '2026-12-07T22:59:00.000Z',
    deadlineLabel: '7. desember kl. 23:59',
    initialTotals: { ja: 0, nei: 0, blank: 0, total: 3 },
    initialVote: null,
    totalsLoadError: false,
  };
  return (
  <main className="landing-hero flex min-h-0 flex-col items-center bg-background px-4 py-12">
    <HeroOpenPollCard snapshot={snapshot} heroPoll={heroPoll} />
  </main>
  );
}
`;

async function writeFixtureRoute() {
  await mkdir(devRoot, { recursive: true });
  await writeFile(join(devRoot, 'page.tsx'), fixturePage);
}

async function removeFixtureRoute() {
  await rm(devRoot, { recursive: true, force: true });
}

async function snap(page, url, name, viewport) {
  await page.setViewportSize(viewport);
  await page.goto(url, { waitUntil: 'networkidle', timeout: 120_000 });
  await page.waitForTimeout(2500);
  const hero = page.locator('.landing-hero');
  await hero.screenshot({ path: join(outDir, name) });
}

await mkdir(outDir, { recursive: true });
await writeFixtureRoute();

const browser = await chromium.launch();
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  await snap(page, prodUrl, 'hero-before-mobile.png', devices['iPhone 13'].viewport);
  await snap(page, prodUrl, 'hero-before-desktop.png', { width: 1280, height: 900 });
  await snap(page, localUrl, 'hero-after-mobile.png', devices['iPhone 13'].viewport);
  await snap(page, localUrl, 'hero-after-desktop.png', { width: 1280, height: 900 });
} finally {
  await browser.close();
  await removeFixtureRoute();
}

console.log(`Screenshots written to ${outDir}`);