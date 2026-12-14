import assert from 'node:assert/strict';
import { parseCreateBlogDraftBody, parseSocialPostedBody } from '@/lib/blog/ops-payload';

const base = {
  slug: 'test-innlegg',
  title: 'Tittel',
  excerpt: 'Kort ingress',
  body_md: 'Avsnitt',
};

const ok = parseCreateBlogDraftBody(base);
assert.equal(ok.ok, true);
if (ok.ok) {
  assert.equal(ok.input.excerpt, 'Kort ingress');
  assert.ok(ok.input.bluesky_text);
}

const longExcerpt = parseCreateBlogDraftBody({
  ...base,
  excerpt: 'a'.repeat(301),
});
assert.equal(longExcerpt.ok, false);

const longTitle = parseCreateBlogDraftBody({
  ...base,
  title: 'a'.repeat(111),
});
assert.equal(longTitle.ok, false);

const longBluesky = parseCreateBlogDraftBody({
  ...base,
  bluesky_text: '🙂'.repeat(400),
});
assert.equal(longBluesky.ok, false);

const explicitEmptyBluesky = parseCreateBlogDraftBody({
  ...base,
  bluesky_text: '',
});
assert.equal(explicitEmptyBluesky.ok, true);
if (explicitEmptyBluesky.ok) {
  assert.equal(explicitEmptyBluesky.input.bluesky_text, '');
}

const milestoneBlog = parseCreateBlogDraftBody({
  ...base,
  source_event: 'milestone:2026-q1',
});
assert.equal(milestoneBlog.ok, true);
if (milestoneBlog.ok) {
  assert.equal(milestoneBlog.input.bluesky_text, '');
}

const researchBlog = parseCreateBlogDraftBody({
  ...base,
  category: 'forklart',
  source_event: 'research:550e8400-e29b-41d4-a716-446655440000',
  review_note: 'Fra research-utkast',
});
assert.equal(researchBlog.ok, true);
if (researchBlog.ok) {
  assert.equal(researchBlog.input.category, 'forklart');
  assert.equal(researchBlog.input.source_event, 'research:550e8400-e29b-41d4-a716-446655440000');
  assert.equal(researchBlog.input.review_note, 'Fra research-utkast');
}

const withArgumentMap = parseCreateBlogDraftBody({
  ...base,
  argumentMap: {
    theme: 'Klima',
    week_start: '2026-12-01',
    arguments_for: [{ argument: 'Raskere omstilling', count: 4, delta: 4 }],
    arguments_against: [],
    source_counts: { horingssvar: 0, stortinget: 2, rss: 1, kommentarer: 1 },
    generated_at: '2026-12-14T08:00:00.000Z',
  },
});
assert.equal(withArgumentMap.ok, true);
if (withArgumentMap.ok) {
  assert.equal(withArgumentMap.input.argumentMap?.theme, 'Klima');
}

const badArgumentMap = parseCreateBlogDraftBody({
  ...base,
  argumentMap: { theme: 'X', week_start: 'not-a-date' },
});
assert.equal(badArgumentMap.ok, false);

const social = parseSocialPostedBody({ slug: 'test-innlegg', bluesky_uri: 'at://x' });
assert.equal(social.ok, true);

console.log('lib/blog/ops-payload.test.ts ok');
