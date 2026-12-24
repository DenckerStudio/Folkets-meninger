import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { STORTINGET_RAW_SAKER_FETCH_REVALIDATE_SECONDS } from '@/lib/stortinget-saker-cache';

const pageSrc = readFileSync(join(process.cwd(), 'app/blogg/[slug]/page.tsx'), 'utf8');
const cacheSrc = readFileSync(join(process.cwd(), 'lib/stortinget-saker-cache.ts'), 'utf8');

assert.match(pageSrc, /export const revalidate = 3600;/);
assert.match(pageSrc, /generateStaticParams/);
assert.doesNotMatch(pageSrc, /export const dynamic\s*=\s*['"]force-dynamic['"]/);
assert.doesNotMatch(pageSrc, /cache:\s*['"]no-store['"]/);

assert.doesNotMatch(cacheSrc, /fetchRawSakerFromStortinget[\s\S]*cache:\s*['"]no-store['"]/);
assert.match(cacheSrc, /revalidate:\s*STORTINGET_RAW_SAKER_FETCH_REVALIDATE_SECONDS/);
assert.equal(STORTINGET_RAW_SAKER_FETCH_REVALIDATE_SECONDS, 1800);

const sentryOpts = readFileSync(join(process.cwd(), 'lib/glitchtip/sentry-options.ts'), 'utf8');
assert.match(sentryOpts, /glitchtipBeforeSend/);
assert.match(sentryOpts, /GLITCHTIP_IGNORED_CLIENT_ABORT_MESSAGES/);

console.log('lib/blog/blog-post-route-config.test.ts ok');