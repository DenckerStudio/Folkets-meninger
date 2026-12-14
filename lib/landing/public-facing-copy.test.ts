import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();

const SCANNED_FILES = [
  'components/landing-about.tsx',
  'lib/landing/om-content.ts',
  'app/om-oss/page.tsx',
  'app/faq/page.tsx',
] as const;

const BANNED_PHRASES = ['når betaling er aktivert', 'uten persondata i teksten'] as const;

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