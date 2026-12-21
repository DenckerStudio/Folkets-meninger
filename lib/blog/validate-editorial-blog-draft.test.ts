import assert from 'node:assert/strict';
import {
  countWordsInBlogMarkdown,
  isPlaceholderBlogDraftTitle,
  parseValidatedEditorialBlogDraftSources,
  stripMarkdownForWordCount,
  validateEditorialBlogDraftInput,
} from '@/lib/blog/validate-editorial-blog-draft';

const word = 'ord';
const longBody = Array.from({ length: 150 }, (_, index) => `${word}${index}`).join(' ');
const markdownBody = `## Innledning

${longBody}

Avslutning med [lenke](https://example.com).`;

assert.equal(countWordsInBlogMarkdown(longBody), 150);
assert.ok(countWordsInBlogMarkdown(markdownBody) >= 150);
assert.ok(stripMarkdownForWordCount('## Tittel\n\nTekst **fet** og `kode`.').includes('Tekst'));

const ok = validateEditorialBlogDraftInput({
  editorialMarkdown: markdownBody,
  title: 'Formueskatt i 2026',
});
assert.equal(ok.ok, true);
if (ok.ok) {
  assert.match(ok.body_md, /Innledning/);
}

const stub = validateEditorialBlogDraftInput({
  editorialMarkdown: 'For kort tekst her.',
});
assert.equal(stub.ok, false);
if (!stub.ok) {
  assert.equal(stub.error_code, 'editorial_too_short');
}

for (const title of ['For forslaget', 'for forslaget', 'Uten tittel', 'test', 'ab']) {
  assert.equal(isPlaceholderBlogDraftTitle(title), true, title);
  const rejected = validateEditorialBlogDraftInput({
    editorialMarkdown: markdownBody,
    title,
  });
  assert.equal(rejected.ok, false);
  if (!rejected.ok) {
    assert.equal(rejected.error_code, 'placeholder_title');
  }
}

const badSources = parseValidatedEditorialBlogDraftSources([
  { title: 'NRK', url: 'ftp://example.com' },
]);
assert.equal(badSources.ok, false);

const goodSources = parseValidatedEditorialBlogDraftSources([
  { label: 'NRK', url: 'https://www.nrk.no/sak' },
  { title: 'VG', url: 'https://www.vg.no/sak' },
]);
assert.equal(goodSources.ok, true);
if (goodSources.ok) {
  assert.equal(goodSources.sources.length, 2);
}

const sourcesValidation = validateEditorialBlogDraftInput({
  editorialMarkdown: markdownBody,
  sources: [{ url: 'https://x.no', title: 'X' }],
});
assert.equal(sourcesValidation.ok, true);

const urlOnly = parseValidatedEditorialBlogDraftSources([{ url: 'https://www.nrk.no/sak/1' }]);
assert.equal(urlOnly.ok, true);
if (urlOnly.ok) {
  assert.equal(urlOnly.sources[0]?.label, 'nrk.no');
}

const rejected = parseValidatedEditorialBlogDraftSources([
  { url: 'javascript:alert(1)', title: 'X' },
]);
assert.equal(rejected.ok, false);

console.log('lib/blog/validate-editorial-blog-draft.test.ts ok');