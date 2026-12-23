import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

for (const path of ['app/api/polls/route.ts', 'app/api/stance/route.ts']) {
  const src = readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
  assert.match(src, /checkRateLimit/, `${path} must call checkRateLimit`);
  assert.match(src, /status: 429/, `${path} must return 429 when limited`);
  assert.match(src, /Retry-After/, `${path} must set Retry-After header`);
}

console.log('lib/cap/polls-stance-rate-limits.test.ts: ok');