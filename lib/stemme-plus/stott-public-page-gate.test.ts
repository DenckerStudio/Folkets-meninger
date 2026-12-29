import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isStottPublicPageAvailable } from '@/lib/stemme-plus/stott-public-page-gate';
import { isPublicDonationsEnabled } from '@/lib/product/flags';

assert.equal(isStottPublicPageAvailable(false), false);
assert.equal(isStottPublicPageAvailable(true), true);

const prev = process.env.FM_PUBLIC_DONATIONS_ENABLED;
try {
  delete process.env.FM_PUBLIC_DONATIONS_ENABLED;
  assert.equal(isStottPublicPageAvailable(isPublicDonationsEnabled()), false);

  process.env.FM_PUBLIC_DONATIONS_ENABLED = 'true';
  assert.equal(isStottPublicPageAvailable(isPublicDonationsEnabled()), true);
} finally {
  if (prev === undefined) delete process.env.FM_PUBLIC_DONATIONS_ENABLED;
  else process.env.FM_PUBLIC_DONATIONS_ENABLED = prev;
}

const page = readFileSync(new URL('../../app/stott/page.tsx', import.meta.url), 'utf8');
assert.match(page, /isStottPublicPageAvailable/);
assert.match(page, /notFound/);

console.log('lib/stemme-plus/stott-public-page-gate.test.ts ok');