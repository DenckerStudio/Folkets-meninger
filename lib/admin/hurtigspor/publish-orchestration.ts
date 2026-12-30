import type { HurtigsporGeneratedContent } from '@/lib/admin/hurtigspor/types';
import { buildDualLinkSomeText, clampSomeText } from '@/lib/admin/hurtigspor/some-text';
import type { HurtigsporPublishDeps, HurtigsporPublishResult } from '@/lib/admin/hurtigspor/publish-types';

const PUBLIC_BLOG_BASE = 'https://www.folkets-meninger.no/blogg';

export type PublishOrchestrationDeps = {
  createDraft: NonNullable<HurtigsporPublishDeps['createDraft']>;
  patchPost: NonNullable<HurtigsporPublishDeps['patchPost']>;
  createPostiz: NonNullable<HurtigsporPublishDeps['createPostiz']>;
  shortLink: NonNullable<HurtigsporPublishDeps['shortLink']>;
  normalizeBlogSlug: (title: string) => string;
};

export async function orchestrateHurtigsporPublish(params: {
  content: HurtigsporGeneratedContent;
  factReceiptText: string;
  editorKey: string;
  postizEnabled: boolean;
  shouldAbort?: () => Promise<boolean>;
  deps: PublishOrchestrationDeps;
}): Promise<HurtigsporPublishResult> {
  const { content, deps } = params;
  const slug =
    deps.normalizeBlogSlug(content.blogTitle).slice(0, 80) ||
    `hurtigspor-${Date.now()}`;

  const draft = await deps.createDraft({
    slug,
    title: content.blogTitle,
    excerpt: content.blogExcerpt,
    body_md: content.blogBodyMd,
    category: 'vedtatt',
    fact_receipt: params.factReceiptText,
    sources: [{ label: 'Primærkilde', url: content.primarySourceUrl }],
    source_event: `hurtigspor:${slug}`,
  });
  if (!draft.ok) {
    return { ok: false, error: draft.error };
  }

  const blogPublicUrl = `${PUBLIC_BLOG_BASE}/${draft.slug}`;
  let shareUrl = blogPublicUrl;
  try {
    const linkForSome = await deps.shortLink(blogPublicUrl, { tags: ['hurtigspor'] });
    if (linkForSome.ok && linkForSome.shortUrl.shortUrl) {
      shareUrl = linkForSome.shortUrl.shortUrl;
    }
  } catch {
    shareUrl = blogPublicUrl;
  }

  const someLine = buildDualLinkSomeText({
    title: content.blogTitle,
    primaryUrl: content.primarySourceUrl,
    blogUrl: shareUrl,
  });

  const patch = await deps.patchPost(
    draft.id,
    { _status: 'published', review: { state: 'godkjent' } },
    params.editorKey,
  );
  if (!patch.ok || patch.doc._status !== 'published') {
    return { ok: false, error: 'CMS publisering feilet.' };
  }

  const postiz: { x?: string; bluesky?: string } = {};
  if (params.postizEnabled) {
    const nowIso = new Date().toISOString();
    const xText = clampSomeText(someLine, 280);
    const bskyText = clampSomeText(someLine, 300);

    if (await params.shouldAbort?.()) {
      return { ok: false, error: 'Stoppet før SoMe-publisering.' };
    }
    const x = await deps.createPostiz({
      channel: 'x',
      content: xText,
      publishAtUtc: nowIso,
      type: 'schedule',
    });
    if (!x.ok) {
      return { ok: false, error: 'Postiz feilet — SoMe ikke planlagt.' };
    }
    postiz.x = x.postId;

    if (await params.shouldAbort?.()) {
      return { ok: false, error: 'Stoppet før Bluesky-publisering.' };
    }
    const bluesky = await deps.createPostiz({
      channel: 'bluesky',
      content: bskyText,
      publishAtUtc: nowIso,
      type: 'schedule',
    });
    if (!bluesky.ok) {
      return { ok: false, error: 'Postiz feilet — SoMe ikke planlagt.' };
    }
    postiz.bluesky = bluesky.postId;
  }

  return {
    ok: true,
    cmsPostId: draft.id,
    cmsSlug: draft.slug,
    blogPublicUrl,
    postiz,
  };
}