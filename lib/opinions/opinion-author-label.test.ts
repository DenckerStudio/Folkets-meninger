import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const source = readFileSync(
  join(process.cwd(), 'components/opinions/opinion-author-label.tsx'),
  'utf-8',
);

assert.match(source, /Systemgenerert/);
assert.match(source, /DEBATE_SUMMARY_SOURCE_LABEL/);
assert.doesNotMatch(source, /\bAI\b/);

console.log('components/opinions/opinion-author-label.test.ts ok');