import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildEmbedContentSecurityPolicy,
  buildMainSiteContentSecurityPolicy,
} from '@/lib/security/content-security-policy';

const mainCsp = buildMainSiteContentSecurityPolicy();
assert.match(mainCsp, /default-src 'self'/);
assert.match(mainCsp, /object-src 'none'/);
assert.match(mainCsp, /base-uri 'self'/);
assert.match(mainCsp, /frame-ancestors 'self'/);
assert.doesNotMatch(mainCsp, /'unsafe-eval'/);
assert.match(mainCsp, /'wasm-unsafe-eval'/);
assert.match(mainCsp, /script-src[^;]*https:\/\/svar\.heyklever\.app/);
assert.match(mainCsp, /connect-src[^;]*https:\/\/svar\.heyklever\.app/);
assert.match(mainCsp, /connect-src[^;]*https:\/\/cdn\.jsdelivr\.net/);
assert.match(mainCsp, /media-src[^;]*'self'[^;]*blob:/);
assert.match(mainCsp, /worker-src[^;]*'self'[^;]*blob:/);
assert.match(mainCsp, /https:\/\/data\.stortinget\.no/);
assert.match(mainCsp, /https:\/\/supabase\.heyklever\.app/);
assert.match(mainCsp, /https:\/\/svar\.heyklever\.app/);

const embedCsp = buildEmbedContentSecurityPolicy();
assert.match(embedCsp, /default-src 'self'/);
assert.match(embedCsp, /frame-ancestors \*/);
assert.doesNotMatch(embedCsp, /'unsafe-eval'/);

const nextConfig = readFileSync(join(process.cwd(), 'next.config.ts'), 'utf8');
assert.match(nextConfig, /Content-Security-Policy[^-]/);
assert.doesNotMatch(nextConfig, /Content-Security-Policy-Report-Only/);
assert.match(nextConfig, /buildMainSiteContentSecurityPolicy/);
assert.match(nextConfig, /buildEmbedContentSecurityPolicy/);

console.log('lib/security/content-security-policy.test.ts: ok');