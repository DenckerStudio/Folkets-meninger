import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(process.cwd(), 'components/motion/21st/public/in-view.tsx'), 'utf8');

assert.match(src, /AT_REST.*opacity:\s*1/, 'at-rest state keeps full opacity');
assert.doesNotMatch(
  src,
  /opacity:\s*0/,
  'does not use opacity 0 in motion states',
);

console.log('components/motion/web/web-in-view.test.ts ok');