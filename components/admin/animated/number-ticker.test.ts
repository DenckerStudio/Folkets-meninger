import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(
  join(process.cwd(), 'components/admin/animated/number-ticker.tsx'),
  'utf8',
);

assert.match(src, /\{formattedFinal\}/, 'ticker skal rendre sluttverdi i markup (SSR/hydration)');
assert.match(
  src,
  /startValue === undefined/,
  'count-up kun når startValue er eksplisitt satt',
);
assert.doesNotMatch(
  src,
  /startValue = 0/,
  'skal ikke defaulte til 0 i skjermbilder før animasjon',
);

console.log('components/admin/animated/number-ticker.test.ts: ok');