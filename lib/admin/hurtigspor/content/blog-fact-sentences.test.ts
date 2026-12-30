import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildBlogFactSentences } from '@/lib/admin/hurtigspor/content/blog-fact-sentences';

const fixtures = join(import.meta.dirname, '../fixtures');
const bevapning = readFileSync(join(fixtures, 'bevapning-regjeringen-2026-12-30.txt'), 'utf8');
const built = buildBlogFactSentences({ bodyText: bevapning, eventKind: 'lov_ikrafttredelse' });
assert.equal(built.ok, true);
if (built.ok) {
  assert.ok(built.sentences.length >= 2);
  assert.match(built.sentences.join(' '), /1\. januar 2027/);
  assert.doesNotMatch(built.sentences.join(' '), /\bnå\b/i);
}

console.log('lib/admin/hurtigspor/content/blog-fact-sentences.test.ts: ok');