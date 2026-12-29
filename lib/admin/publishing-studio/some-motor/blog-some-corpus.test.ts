import assert from 'node:assert/strict';
import {
  buildBlogSomeBundle,
  isVagueSomeBody,
} from '@/lib/admin/publishing-studio/some-motor/blog-some-corpus';
import type { BlogPostPublic } from '@/lib/blog/types';
import { formatMilestoneLabel } from '@/lib/admin/publishing-studio/some-motor/sak-milestone';

function minimalPost(overrides: Partial<BlogPostPublic>): BlogPostPublic {
  return {
    slug: 'test-slug',
    title: 'Tittel',
    excerpt: '',
    body_md: '',
    tags: [],
    related_sak_ids: [],
    related_horing_ids: [],
    published_at: '2026-12-01',
    updated_at: null,
    category_slug: null,
    category_name: null,
    featured: false,
    hero_image_url: null,
    reading_time_minutes: 3,
    authors: [],
    ai_assisted: true,
    seo_title: null,
    seo_description: null,
    author_label: 'Folkets Meninger',
    sources: [],
    argument_map: null,
    ...overrides,
  };
}

assert.equal(isVagueSomeBody('Fossilreklame — les mer på Folkets Meninger.'), true);
assert.equal(
  isVagueSomeBody(
    'MDG-representanter vil forby fossil reklame. Energi- og miljøkomiteen behandler forslaget.',
  ),
  false,
);

const thin = buildBlogSomeBundle(
  minimalPost({
    title: 'Høring om skog',
    excerpt: 'Kort ingress uten detaljer.',
    body_md: 'Én setning.',
  }),
);
assert.equal(thin.ok, false);

const rich = buildBlogSomeBundle(
  minimalPost({
    title: 'Forbud mot fossil reklame',
    excerpt: 'Representanter fra MDG vil forby reklame for fossil energi.',
    body_md: `## Bakgrunn

MDG har fremmet representantforslag om å forby reklame for fossil energi. Energi- og miljøkomiteen
behandler innstillingen, og planlagt behandling i Stortinget er 7. januar 2027. Forslaget kan få
konsekvenser for medieplassering og sponsing i kultur- og idrettsarrangement.`,
  }),
);
assert.equal(rich.ok, true);
if (rich.ok) {
  assert.match(rich.sourceCorpus, /Artikkel \(utdrag\)/);
  assert.match(rich.suggestedBody, /forby reklame|fossil/i);
  assert.doesNotMatch(rich.suggestedBody, /les mer på Folkets Meninger/i);
  assert.doesNotMatch(rich.sourceCorpus, /BakgrunnMDG/i);
}

assert.match(formatMilestoneLabel('soon:2027-01-07'), /Votering planlagt 7\. januar 2027/);
assert.doesNotMatch(formatMilestoneLabel('soon:2027-01-07'), /8\. januar/);

console.log('lib/admin/publishing-studio/some-motor/blog-some-corpus.test.ts: ok');