#!/usr/bin/env node
/**
 * Render magic_link auth email with example OTP to PNG (for PR / review).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const artifacts =
  process.env.CURSOR_ARTIFACTS_DIR || '/opt/cursor/artifacts';

const templatePath = path.join(root, 'supabase/templates/auth/magic_link.html');
let html = fs.readFileSync(templatePath, 'utf8');
const exampleOtp = '654321';
html = html
  .replace(/\{\{\s*\.Token\s*\}\}/g, exampleOtp)
  .replace(/\{\{\s*\.SiteURL\s*\}\}/g, 'https://www.folkets-meninger.no')
  .replace(
    /\{\{\s*\.ConfirmationURL\s*\}\}/g,
    'https://www.folkets-meninger.no/auth/login?example=1',
  );

fs.mkdirSync(artifacts, { recursive: true });
const outPng = path.join(artifacts, 'auth-email-magic-link-preview.png');
const outHtml = path.join(artifacts, 'auth-email-magic-link-preview.html');
fs.writeFileSync(outHtml, html);

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 560, height: 720 } });
  await page.setContent(html, { waitUntil: 'load' });
  await page.screenshot({ path: outPng, fullPage: true });
} finally {
  await browser.close();
}

console.log(`Wrote ${outPng}`);