import { defineConfig } from '@playwright/test';
import { FM_MOBILE_BASE_URL } from './e2e/mobile/fm-production-routes';

/**
 * Real-device mobile browser tests (Android Chrome via Playwright Android).
 * Future: apps/mobile Capacitor builds can reuse e2e/mobile/* with FM_MOBILE_BASE_URL.
 */
export default defineConfig({
  testDir: './e2e/mobile',
  testMatch: 'android.spec.ts',
  timeout: 180_000,
  expect: { timeout: 60_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'e2e/mobile/report/android' }],
  ],
  outputDir: 'e2e/mobile/test-results/android',
  use: {
    baseURL: FM_MOBILE_BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});