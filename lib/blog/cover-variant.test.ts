import assert from 'node:assert/strict';
import { blogCoverVariant } from '@/lib/blog/cover-variant';

assert.equal(blogCoverVariant(''), 0);

const slug = 'eksempel-innlegg-2025';
assert.equal(blogCoverVariant(slug), blogCoverVariant(slug));

const slugs = [
  'a',
  'bb',
  'ccc',
  'dddd',
  'eeeee',
  'ffffff',
  'ggggggg',
  'hhhhhhhh',
  'iiiiiiiii',
  'jjjjjjjjjj',
];
const variants = new Set(slugs.map((s) => blogCoverVariant(s)));
for (const v of variants) {
  assert.ok(v === 0 || v === 1 || v === 2, `unexpected variant ${String(v)}`);
}

console.log('lib/blog/cover-variant.test.ts ok');