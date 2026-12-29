import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(
  new URL('../../components/stemme-plus/support-pool-heart.tsx', import.meta.url),
  'utf8',
);
const sectionSrc = readFileSync(
  new URL('../../components/stemme-plus/support-pool-section.tsx', import.meta.url),
  'utf8',
);

assert.match(src, /#BA0C2F/);
assert.match(src, /#00205B/);
assert.match(src, /formatSupportPoolPercent/);
assert.match(src, /fill-border/);
assert.match(src, /dark:fill-muted/);
assert.doesNotMatch(src, /hsl\(var\(--muted\)\)/);
assert.match(src, /isBeforeSupportPoolPeriodStart/);
assert.match(sectionSrc, /json\.pool/);

console.log('lib/stemme-plus/support-pool-heart.test.ts: ok');