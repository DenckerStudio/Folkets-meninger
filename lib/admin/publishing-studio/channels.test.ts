import assert from 'node:assert/strict';
import {
  checkSomeHashtags,
  checkSomeLinkUrl,
  composeSomePostText,
  effectiveSomeTextLength,
  normalizeHashtags,
  someLengthStatus,
} from '@/lib/admin/publishing-studio/channels';

assert.deepEqual(normalizeHashtags([' folketsmeninger ', '#Stortinget', 'ugly tag']), [
  '#folketsmeninger',
  '#Stortinget',
  '#uglytag',
]);
assert.deepEqual(normalizeHashtags(['#bad-hyphen']), []);

const longUrl = `https://www.folkets-meninger.no/blogg/${'a'.repeat(120)}`;
const xText = `Les mer ${longUrl}`;
assert.equal(effectiveSomeTextLength('x', xText), 7 + 1 + 23);
assert.equal(effectiveSomeTextLength('bluesky', xText), xText.length);

const composed = composeSomePostText({
  body: 'Ny sak i Stortinget.',
  linkUrl: 'https://www.folkets-meninger.no/dashboard/sak/1',
  hashtags: ['#folketsmeninger'],
});
assert.match(composed, /Ny sak/);
assert.match(composed, /#folketsmeninger/);

const under = someLengthStatus('x', 'Kort tekst');
assert.equal(under.status, 'ok');

const over = someLengthStatus('x', 'x'.repeat(400));
assert.equal(over.status, 'over');

assert.equal(checkSomeLinkUrl('not-a-url').ok, false);
assert.equal(checkSomeLinkUrl('https://www.folkets-meninger.no/blogg/test').ok, true);

assert.equal(checkSomeHashtags(['#ok_tag']).ok, true);
assert.equal(checkSomeHashtags(['bad-hyphen']).ok, false);

console.log('lib/admin/publishing-studio/channels.test.ts: ok');