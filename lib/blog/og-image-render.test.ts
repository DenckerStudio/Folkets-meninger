import assert from 'node:assert/strict';
import React from 'react';
import { test } from 'node:test';
import {
  BLOG_OG_SIZE,
  renderBlogCmsUnavailableOgImage,
  renderBlogPostOgImageForPost,
} from '@/lib/blog/og-image';
import { mapPayloadPostToPublic } from '@/lib/cms/map-post';
import type { PayloadPost } from '@/lib/cms/types';

(globalThis as typeof globalThis & { React: typeof React }).React = React;

function assertPngDimensions(buffer: Buffer) {
  assert.ok(buffer.length > 200, 'expected non-trivial PNG payload');
  assert.equal(buffer.readUInt32BE(16), BLOG_OG_SIZE.width);
  assert.equal(buffer.readUInt32BE(20), BLOG_OG_SIZE.height);
}

async function bufferFromImageResponse(response: Response | Awaited<ReturnType<typeof renderBlogCmsUnavailableOgImage>>) {
  return Buffer.from(await response.arrayBuffer());
}

const basePost = {
  id: 'og-test-1',
  slug: 'eksempel-artikkel',
  bodyMarkdown: 'Kort brødtekst.',
} as PayloadPost;

test('blog OG PNG renders for published post with optional fields missing', async () => {
  const mapped = mapPayloadPostToPublic({
    ...basePost,
    title: undefined,
    excerpt: undefined,
    category: null,
    heroImage: null,
    publishedAt: null,
  } as unknown as PayloadPost);

  const response = await renderBlogPostOgImageForPost(mapped);
  assertPngDimensions(await bufferFromImageResponse(response));
});

test('blog OG PNG renders with title, excerpt and published date', async () => {
  const mapped = mapPayloadPostToPublic({
    ...basePost,
    title: 'Dette er en tittel',
    excerpt: 'Kort ingress som forklarer saken.',
    publishedAt: '2026-03-15T10:00:00.000Z',
  } as PayloadPost);

  const response = await renderBlogPostOgImageForPost(mapped);
  assertPngDimensions(await bufferFromImageResponse(response));
});

test('blog OG unavailable fallback card renders', async () => {
  const response = await renderBlogCmsUnavailableOgImage();
  assertPngDimensions(await bufferFromImageResponse(response));
});