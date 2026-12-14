import assert from 'node:assert/strict';
import { blogCoverVariant, blogCoverVariantStyle } from '@/lib/blog/cover-variant';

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

assert.equal(blogCoverVariantStyle(2).borderColor, null);
assert.equal(blogCoverVariantStyle(0).borderColor, null);
assert.equal(blogCoverVariantStyle(1).borderColor, null);

console.log('lib/blog/cover-variant.test.ts ok');