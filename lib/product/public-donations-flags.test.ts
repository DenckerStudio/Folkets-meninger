import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  isPublicDonationsEnabled,
  isPublicDonationsEnabledPublic,
} from '@/lib/product/flags';

const src = readFileSync(new URL('./flags.ts', import.meta.url), 'utf8');

assert.match(src, /FM_PUBLIC_DONATIONS_ENABLED/);
assert.match(src, /NEXT_PUBLIC_FM_PUBLIC_DONATIONS_ENABLED/);
assert.doesNotMatch(
  src,
  /isPublicDonationsEnabled[\s\S]*readEnvFlag\(/,
);
assert.match(src, /process\.env\.FM_PUBLIC_DONATIONS_ENABLED/);
const serverFn = src.slice(
  src.indexOf('export function isPublicDonationsEnabled'),
  src.indexOf('export function isPublicDonationsEnabledPublic'),
);
assert.doesNotMatch(serverFn, /NEXT_PUBLIC_FM_PUBLIC_DONATIONS_ENABLED/);

const prevFm = process.env.FM_PUBLIC_DONATIONS_ENABLED;
const prevPublic = process.env.NEXT_PUBLIC_FM_PUBLIC_DONATIONS_ENABLED;

function restore() {
  if (prevFm === undefined) delete process.env.FM_PUBLIC_DONATIONS_ENABLED;
  else process.env.FM_PUBLIC_DONATIONS_ENABLED = prevFm;
  if (prevPublic === undefined) delete process.env.NEXT_PUBLIC_FM_PUBLIC_DONATIONS_ENABLED;
  else process.env.NEXT_PUBLIC_FM_PUBLIC_DONATIONS_ENABLED = prevPublic;
}

try {
  delete process.env.FM_PUBLIC_DONATIONS_ENABLED;
  delete process.env.NEXT_PUBLIC_FM_PUBLIC_DONATIONS_ENABLED;
  assert.equal(isPublicDonationsEnabled(), false);
  assert.equal(isPublicDonationsEnabledPublic(), false);

  process.env.FM_PUBLIC_DONATIONS_ENABLED = 'true';
  delete process.env.NEXT_PUBLIC_FM_PUBLIC_DONATIONS_ENABLED;
  assert.equal(isPublicDonationsEnabled(), true);
  assert.equal(isPublicDonationsEnabledPublic(), false);

  delete process.env.FM_PUBLIC_DONATIONS_ENABLED;
  process.env.NEXT_PUBLIC_FM_PUBLIC_DONATIONS_ENABLED = 'yes';
  assert.equal(isPublicDonationsEnabled(), false);
  assert.equal(isPublicDonationsEnabledPublic(), true);

  process.env.FM_PUBLIC_DONATIONS_ENABLED = 'false';
  process.env.NEXT_PUBLIC_FM_PUBLIC_DONATIONS_ENABLED = 'true';
  assert.equal(isPublicDonationsEnabled(), false);
} finally {
  restore();
}

const footer = readFileSync(
  new URL('../../components/landing-footer.tsx', import.meta.url),
  'utf8',
);
assert.match(footer, /publicDonationsEnabled/);
assert.doesNotMatch(footer, /isPublicDonationsEnabledPublic/);

console.log('lib/product/public-donations-flags.test.ts ok');