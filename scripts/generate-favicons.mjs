/**
 * Regenerate favicons and PWA icon files from the Stemme & dialog brand pack.
 * Run from repo root:
 *   npm install --no-save sharp png-to-ico
 *   node scripts/generate-favicons.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const brandDir = path.join(root, 'public/brand/png');

const sourcePath = path.join(brandDir, 'symbol-light-512.png');

async function readBrandPng(name) {
  return fs.readFile(path.join(brandDir, name));
}

async function resize(master, size) {
  return sharp(master)
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
}

async function main() {
  const master = await fs.readFile(sourcePath);
  await fs.mkdir(path.join(root, 'favicon'), { recursive: true });
  await fs.writeFile(path.join(root, 'favicon/logo-master.png'), master);

  const favicon16 = await readBrandPng('favicon-16.png');
  const favicon32 = await readBrandPng('favicon-32.png');
  const favicon48 = await resize(master, 48);
  const icon192 = await readBrandPng('app-icon-ios-192.png');
  const icon512 = await readBrandPng('app-icon-ios-512.png');
  const apple = await readBrandPng('app-icon-ios-180.png');
  const mask192 = await readBrandPng('app-icon-android-maskable-192.png');
  const mask512 = await readBrandPng('app-icon-android-maskable-512.png');

  const appDir = path.join(root, 'app');
  const publicDir = path.join(root, 'public');
  const artifactsDir = '/opt/cursor/artifacts';

  await fs.writeFile(path.join(appDir, 'icon.png'), favicon32);
  await fs.writeFile(path.join(appDir, 'apple-icon.png'), apple);

  const ico = await pngToIco([favicon16, favicon32, favicon48]);
  await fs.writeFile(path.join(appDir, 'favicon.ico'), ico);
  await fs.writeFile(path.join(publicDir, 'favicon.ico'), ico);

  await fs.writeFile(path.join(publicDir, 'icon-192.png'), icon192);
  await fs.writeFile(path.join(publicDir, 'icon-512.png'), icon512);
  await fs.writeFile(path.join(publicDir, 'icon-192-maskable.png'), mask192);
  await fs.writeFile(path.join(publicDir, 'icon-512-maskable.png'), mask512);

  await fs.copyFile(
    path.join(root, 'public/brand/svg/favicon.svg'),
    path.join(publicDir, 'favicon.svg'),
  );

  const preview = await sharp({
    create: {
      width: 16 + 32 + 180 + 40,
      height: 200,
      channels: 4,
      background: { r: 240, g: 240, b: 240, alpha: 1 },
    },
  })
    .composite([
      { input: favicon16, top: 92, left: 10 },
      { input: favicon32, top: 84, left: 36 },
      { input: apple, top: 10, left: 90 },
    ])
    .png()
    .toBuffer();

  await fs.mkdir(artifactsDir, { recursive: true });
  await fs.writeFile(path.join(artifactsDir, 'favicon-preview-16-32-180.png'), preview);
  for (const [s, buf] of [
    [16, favicon16],
    [32, favicon32],
    [180, apple],
  ]) {
    await fs.writeFile(path.join(artifactsDir, `favicon-${s}.png`), buf);
  }

  console.log('Generated favicons OK');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});