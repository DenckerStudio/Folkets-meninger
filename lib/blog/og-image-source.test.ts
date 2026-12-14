import assert from 'node:assert/strict';
import {
  blogHeroImageOgCandidateUrls,
  blogOgImageSource,
} from '@/lib/blog/og-image-source';

assert.equal(blogOgImageSource(null), 'typographic');
assert.equal(blogOgImageSource(undefined), 'typographic');
assert.equal(blogOgImageSource(''), 'typographic');
assert.equal(blogOgImageSource('   '), 'typographic');
assert.equal(blogOgImageSource('https://cdn.example/a.jpg'), 'hero');

const cardUrl = 'https://cms.example/media/photo-800x450.webp';
const candidates = blogHeroImageOgCandidateUrls(cardUrl);
assert.deepEqual(candidates, [
  cardUrl,
  'https://cms.example/media/photo-1200x630.webp',
]);

console.log('lib/blog/og-image-source.test.ts ok');