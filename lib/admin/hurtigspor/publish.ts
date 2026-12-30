import { createPostizDraftFromStudio, isPostizPublishConfigured } from '@/lib/admin/publishing-studio/postiz-client';
import { createShlinkShortUrlSequential } from '@/lib/admin/publishing-studio/some-motor/short-link';
import { payloadPatchPost } from '@/lib/cms/payload-update';
import { getCmsEditorKey } from '@/lib/cms/payload-client';
import { createBlogDraft } from '@/lib/blog/service';
import { normalizeBlogSlug } from '@/lib/blog/slug';
import type { HurtigsporGeneratedContent } from '@/lib/admin/hurtigspor/types';

export type HurtigsporPublishDeps = {
  createDraft?: typeof createBlogDraft;
  patchPost?: typeof payloadPatchPost;
  createPostiz?: typeof createPostizDraftFromStudio;
  shortLink?: typeof createShlinkShortUrlSequential;
  editorKey?: string | null;
};

export type HurtigsporPublishResult =
  | {
      ok: true;
      cmsPostId: string;
      cmsSlug: string;
      blogPublicUrl: string;
      postiz: { x?: string; bluesky?: string };
    }
  | { ok: false; error: string };

const PUBLIC_BLOG_BASE = 'https://www.folkets-meninger.no/blogg';

export async function publishHurtigsporItem(params: {
  content: HurtigsporGeneratedContent;
  factReceiptText: string;
  deps?: HurtigsporPublishDeps;
}): Promise<HurtigsporPublishResult> {
  const deps = params.deps ?? {};
  const createDraft = deps.createDraft ?? createBlogDraft;
  const patchPost = deps.patchPost ?? payloadPatchPost;
  const createPostiz = deps.createPostiz ?? createPostizDraftFromStudio;
  const shortLink = deps.shortLink ?? createShlinkShortUrlSequential;
  const editorKey = deps.editorKey ?? getCmsEditorKey();

  if (!editorKey) {
    return { ok: false, error: 'CMS-redigeringsnøkkel mangler.' };
  }

  const slug =
    normalizeBlogSlug(params.content.blogTitle).slice(0, 80) ||
    `hurtigspor-${Date.now()}`;
  const draft = await createDraft({
    slug,
    title: params.content.blogTitle,
    excerpt: params.content.blogExcerpt,
    body_md: params.content.blogBodyMd,
    category: 'vedtatt',
    fact_receipt: params.factReceiptText,
    sources: [{ label: 'Primærkilde', url: params.content.primarySourceUrl }],
    source_event: `hurtigspor:${slug}`,
  });
  if (!draft.ok) {
    return { ok: false, error: draft.error };
  }

  const blogPublicUrl = `${PUBLIC_BLOG_BASE}/${draft.slug}`;
  let shareUrl = blogPublicUrl;
  try {
    const linkForSome = await shortLink(blogPublicUrl, { tags: ['hurtigspor'] });
    if (linkForSome.ok && linkForSome.shortUrl.shortUrl) {
      shareUrl = linkForSome.shortUrl.shortUrl;
    }
  } catch {
    shareUrl = blogPublicUrl;
  }

  const primaryUrl = params.content.primarySourceUrl;
  const someLine = buildDualLinkSomeText({
    title: params.content.blogTitle,
    primaryUrl,
    blogUrl: shareUrl,
  });

  const postiz: { x?: string; bluesky?: string } = {};
  let postizRequired = false;
  let postizOk = true;
  if (isPostizPublishConfigured()) {
    postizRequired = true;
    const nowIso = new Date().toISOString();
    const xText = clampText(someLine, 280);
    const bskyText = clampText(someLine, 300);
    const x = await createPostiz({ channel: 'x', content: xText, publishAtUtc: nowIso, type: 'schedule' });
    if (x.ok) postiz.x = x.postId;
    else postizOk = false;
    const bluesky = await createPostiz({
      channel: 'bluesky',
      content: bskyText,
      publishAtUtc: nowIso,
      type: 'schedule',
    });
    if (bluesky.ok) postiz.bluesky = bluesky.postId;
    else postizOk = false;
  }

  if (postizRequired && !postizOk) {
    return { ok: false, error: 'Postiz feilet — ingen kanal publisert.' };
  }

  const patch = await patchPost(
    draft.id,
    { _status: 'published', review: { state: 'godkjent' } },
    editorKey,
  );
  if (!patch.ok || patch.doc._status !== 'published') {
    return { ok: false, error: 'CMS publisering feilet.' };
  }

  return {
    ok: true,
    cmsPostId: draft.id,
    cmsSlug: draft.slug,
    blogPublicUrl,
    postiz,
  };
}

export function buildDualLinkSomeText(params: {
  title: string;
  primaryUrl: string;
  blogUrl: string;
}): string {
  return `${params.title.trim()}\n${params.primaryUrl}\n${params.blogUrl}`;
}

function clampText(text: string, max: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trimEnd()}…`;
}