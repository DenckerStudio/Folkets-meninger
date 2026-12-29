import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readdirSync } from 'node:fs';

const webDir = join(process.cwd(), 'components/motion/web');
const files = readdirSync(webDir).filter((name) => name.endsWith('.tsx'));

for (const file of files) {
  const src = readFileSync(join(webDir, file), 'utf8');
  assert.doesNotMatch(src, /hsl\(var\(/, `${file} must not use hsl(var(--token))`);
  assert.doesNotMatch(src, /hsla\(var\(/, `${file} must not use hsla(var(--token))`);
}

console.log('lib/motion/theme-css-colors.test.ts ok');