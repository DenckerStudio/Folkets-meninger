import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();

const SCANNED_FILES = [
  'components/landing-about.tsx',
  'components/landing-footer.tsx',
  'components/trust/trust-doc-layout.tsx',
  'lib/landing/om-content.ts',
  'lib/landing/homepage-copy.ts',
  'lib/legal/terms-content.ts',
  'lib/innspill/public-page-copy.ts',
  'app/om-oss/page.tsx',
  'app/faq/page.tsx',
  'app/personvern/page.tsx',
  'app/vilkar/page.tsx',
  'app/innspill/page.tsx',
  'app/blogg/page.tsx',
  'app/blogg/side/[n]/page.tsx',
] as const;

const BANNED_PHRASES = [
  'når betaling er aktivert',
  'uten persondata i teksten',
  'uten persondata',
  'enkeltpersonforetak',
  'org.nr',
  '934538498',
] as const;

for (const relativePath of SCANNED_FILES) {
  const source = readFileSync(join(ROOT, relativePath), 'utf8');
  for (const phrase of BANNED_PHRASES) {
    assert.doesNotMatch(
      source,
      new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'),
      `${relativePath} must not contain «${phrase}»`,
    );
  }
}

console.log('landing/public-facing-copy.test.ts: ok');