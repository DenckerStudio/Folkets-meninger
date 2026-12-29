import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function listTsxFiles(dir: string, acc: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.next') continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      listTsxFiles(full, acc);
    } else if (name.endsWith('.tsx')) {
      acc.push(full);
    }
  }
  return acc;
}

const visibility = readFileSync(join(root, 'components/marketing-footer-visibility.tsx'), 'utf8');
assert.match(visibility, /isPublicDonationsEnabled/);
assert.match(visibility, /<LandingFooter publicDonationsEnabled=\{publicDonationsEnabled\}/);

const importPattern =
  /from ['"]@\/components\/landing-footer['"]|from ['"]\.\/landing-footer['"]/;
const importers = listTsxFiles(join(root, 'components'))
  .concat(listTsxFiles(join(root, 'app')))
  .filter((file) => importPattern.test(readFileSync(file, 'utf8')))
  .map((file) => file.replace(`${root}/`, ''))
  .sort();

assert.deepEqual(importers, ['components/marketing-footer-visibility.tsx']);

console.log('components/marketing-footer-visibility.test.ts ok');