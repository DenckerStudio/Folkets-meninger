import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';

/** Load `.env.test` into process.env for local e2e (does not override existing vars). */
function loadTestEnv() {
  const envPath = path.join(__dirname, '.env.test');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    if (!line || line.trimStart().startsWith('#')) continue;
    const i = line.indexOf('=');
    if (i === -1) continue;
    const key = line.slice(0, i).trim();
    const value = line.slice(i + 1);
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}

loadTestEnv();

export default defineConfig({
  testDir: './e2e',
  testMatch: 'pwa-offline.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  reporter: 'list',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3000',
    trace: 'on-first-retry',
    serviceWorkers: 'allow',
  },
  projects: [
    {
      name: 'iphone',
      use: {
        ...devices['iPhone 13'],
        // Chromium + iPhone profile: WebKit in Linux CI mishandles offline navigations with SW.
        browserName: 'chromium',
      },
    },
    { name: 'android', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command:
      process.env.FM_PWA_E2E_FULL_BUILD === '1'
        ? 'npm run env:test && npm run build && npm run start'
        : 'npm run env:test && npm run start',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: !process.env.CI || process.env.FM_PWA_E2E_REUSE_SERVER === '1',
    timeout: process.env.FM_PWA_E2E_FULL_BUILD === '1' ? 900_000 : 120_000,
    env: {
      ...process.env,
      NODE_ENV: 'production',
    },
  },
});