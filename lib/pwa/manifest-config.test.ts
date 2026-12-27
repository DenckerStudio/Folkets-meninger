import assert from 'node:assert/strict';
import test from 'node:test';
import { routes } from '@/lib/routes';
import { buildWebAppManifest, PWA_START_URL, PWA_THEME_COLOR } from './manifest-config';

test('web app manifest bruker merkevarefarger og standalone', () => {
  const manifest = buildWebAppManifest();
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.theme_color, PWA_THEME_COLOR);
  assert.equal(manifest.start_url, PWA_START_URL);
  assert.equal(manifest.scope, '/');
});

test('web app manifest har offentlige snarveier til saker, avstemninger og varsler', () => {
  const manifest = buildWebAppManifest();
  const urls = (manifest.shortcuts ?? []).map((s) => s.url);
  assert.deepEqual(urls, [
    routes.saker,
    routes.avstemninger,
    '/dashboard/min-side/innstillinger?del=varsler',
  ]);
});

test('web app manifest lister maskable og any icons', () => {
  const manifest = buildWebAppManifest();
  const maskable = (manifest.icons ?? []).filter((i) => i.purpose === 'maskable');
  assert.equal(maskable.length, 2);
  assert.ok(maskable.every((i) => i.src.includes('maskable')));
});