import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BlogAuthorBox } from '@/components/blog/blog-author-box';
import { BLOG_AI_ASSISTED_AUTHOR_NOTE } from '@/lib/ai/public-display-text';
import { mapPayloadPostToPublic } from '@/lib/cms/map-post';
import type { PayloadPost } from '@/lib/cms/types';

(globalThis as typeof globalThis & { React: typeof React }).React = React;

const authorBoxSrc = readFileSync(
  join(process.cwd(), 'components/blog/blog-author-box.tsx'),
  'utf8',
);

assert.doesNotMatch(
  authorBoxSrc,
  /ai_model_family|modelFamily|model_family/,
  'Forfatterboksen skal ikke lese eller vise modellfamilie',
);

assert.doesNotMatch(authorBoxSrc, /gemma4|gpt-oss/, 'Forfatterboksen skal ikke referere til modellnavn');

assert.match(
  authorBoxSrc,
  /BLOG_AI_ASSISTED_AUTHOR_NOTE/,
  'Forfatterboksen skal bruke felles offentlig formulering',
);

assert.equal(
  BLOG_AI_ASSISTED_AUTHOR_NOTE,
  'Utkast laget med AI-støtte, gjennomgått og godkjent av redaksjonen.',
);

function payloadWithModelFamily(modelFamily: string): PayloadPost {
  return {
    id: 'post-1',
    slug: 'test-innlegg',
    title: 'Test',
    excerpt: 'Kort utdrag',
    bodyMarkdown: 'Brødtekst',
    publishedAt: '2026-12-14T12:00:00.000Z',
    authors: [
      {
        id: 'a1',
        name: 'Folkets Meninger',
        slug: 'folkets-meninger',
        bio: `Bio med (gpt-oss) skal ikke vises`,
      },
    ],
    ai: { assisted: true, modelFamily },
    seo: {
      metaDescription: `SEO med (${modelFamily}) skal strippes`,
    },
  };
}

for (const modelFamily of ['gpt-oss', 'gemma4'] as const) {
  const publicPost = mapPayloadPostToPublic(payloadWithModelFamily(modelFamily));
  assert.equal('ai_model_family' in publicPost, false, `${modelFamily}: offentlig post har ikke modellfelt`);
  assert.equal(publicPost.ai_assisted, true);

  const html = renderToStaticMarkup(React.createElement(BlogAuthorBox, { post: publicPost }));

  assert.ok(
    html.includes(BLOG_AI_ASSISTED_AUTHOR_NOTE),
    `${modelFamily}: viser fast AI-tekst`,
  );
  assert.doesNotMatch(html, new RegExp(modelFamily, 'i'), `${modelFamily}: skal ikke forekomme i HTML`);
  assert.doesNotMatch(html, /\([^)]*(?:gpt|gemma|oss)[^)]*\)/i, `${modelFamily}: ingen parentes med modell`);
  assert.doesNotMatch(html, /Utkast laget med AI-støtte \(/, `${modelFamily}: ingen parentes etter AI-støtte`);
}

console.log('components/blog/blog-author-box.test.ts: ok');