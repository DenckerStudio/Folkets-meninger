import assert from 'node:assert/strict';
import {
  buildInitialHoldingNewsletterBody,
  buildNewsletterBodyWhenAddingBlogItem,
} from '@/lib/admin/publishing-studio/newsletter-blog-append';

const item = {
  id: 'blog:skatt',
  kind: 'blog' as const,
  title: 'Skatt i 2027',
  url: 'https://www.folkets-meninger.no/blogg/skatt',
  teaser: 'Teaser',
  eventDate: null,
};

const emptyBuilt = buildInitialHoldingNewsletterBody({
  introText: 'Intro',
  newItem: item,
});

assert.equal((emptyBuilt.bodyHtml.match(/Les blogginnlegget/g) ?? []).length, 1);
assert.match(emptyBuilt.bodyHtml, /Intro/);

const patched = buildNewsletterBodyWhenAddingBlogItem({
  bodyHtml: '',
  introText: 'Intro',
  itemsRaw: [],
  newItem: item,
});

assert.equal((patched.bodyHtml.match(/Les blogginnlegget/g) ?? []).length, 1);
assert.equal((patched.bodyHtml.match(/Skatt i 2027/g) ?? []).length, 1);

const rawWithExtra = [
  {
    id: 'blog:eldre',
    kind: 'blog',
    title: 'Eldre sak',
    url: 'https://www.folkets-meninger.no/blogg/eldre',
    editorOnly: 'behold',
  },
];

const withExisting = buildNewsletterBodyWhenAddingBlogItem({
  bodyHtml: '<div><p>Eksisterende HTML</p></div>',
  introText: '',
  itemsRaw: rawWithExtra,
  newItem: item,
});

assert.match(withExisting.bodyHtml, /Eksisterende HTML/);
assert.equal((withExisting.items as unknown[]).length, 2);

console.log('lib/admin/publishing-studio/newsletter-blog-append.test.ts: ok');