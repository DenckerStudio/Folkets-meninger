import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const visibility = readFileSync(join(root, 'components/marketing-footer-visibility.tsx'), 'utf8');
assert.match(visibility, /isPublicDonationsEnabled/);
assert.match(visibility, /<LandingFooter publicDonationsEnabled=\{publicDonationsEnabled\}/);

const importers = execSync(
  `rg -l "from ['\\"]@/components/landing-footer['\\"]|from ['\\"]./landing-footer['\\"]" components app --glob "*.tsx"`,
  { cwd: root, encoding: 'utf8' },
)
  .trim()
  .split('\n')
  .filter(Boolean)
  .sort();

assert.deepEqual(importers, ['components/marketing-footer-visibility.tsx']);

console.log('components/marketing-footer-visibility.test.ts ok');