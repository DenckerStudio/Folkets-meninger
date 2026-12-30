import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readdirSync } from 'node:fs';

const motionDirs = [
  join(process.cwd(), 'components/motion/web'),
  join(process.cwd(), 'components/motion/21st/public'),
  join(process.cwd(), 'components/motion/21st/admin'),
  join(process.cwd(), 'components/motion/21st/research'),
];

for (const dir of motionDirs) {
  const files = readdirSync(dir).filter((name) => name.endsWith('.tsx'));
  for (const file of files) {
    const src = readFileSync(join(dir, file), 'utf8');
    const label = `${dir.split('/components/')[1] ?? dir}/${file}`;
    assert.doesNotMatch(src, /hsl\(var\(/, `${label} must not use hsl(var(--token))`);
    assert.doesNotMatch(src, /hsla\(var\(/, `${label} must not use hsla(var(--token))`);
  }
}

console.log('lib/motion/theme-css-colors.test.ts ok');