import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(
  join(process.cwd(), 'components/motion/web/web-number-ticker.tsx'),
  'utf8',
);

assert.match(src, /\{finalLabel\}/, 'renders final value in span children for SSR');
assert.doesNotMatch(
  src,
  /formatNumber\(initialValue/,
  'does not default visible text to startValue (e.g. 0)',
);

console.log('components/motion/web/web-number-ticker.test.ts ok');