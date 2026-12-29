import 'server-only';

import type { BlogApprovalDraftSource } from '@/lib/admin/blog-approval-channel-draft-source';
import { isBlogPostEligibleForChannelDrafts } from '@/lib/admin/blog-approval-channel-drafts-pure';
import { BLOG_DRAFT_EDIT_NOT_CONFIGURED_MESSAGE } from '@/lib/admin/blog-draft-edit-fields';
import { payloadGetPostById } from '@/lib/cms/payload-get-post';
import { getCmsEditorKey } from '@/lib/cms/payload-client';
import type { PayloadPost } from '@/lib/cms/types';

function reviewState(post: PayloadPost): string {
  return post.review?.state ? String(post.review.state) : 'ny';
}

async function loadPostDocument(
  postId: string,
): Promise<{ ok: true; doc: PayloadPost } | { ok: false; status: number; error: string }> {
  const editorKey = getCmsEditorKey();
  if (!editorKey) {
    return { ok: false, status: 503, error: BLOG_DRAFT_EDIT_NOT_CONFIGURED_MESSAGE };
  }

  const draftRes = await payloadGetPostById(postId, { draft: true, apiKey: editorKey });
  if (draftRes.ok) {
    return { ok: true, doc: draftRes.doc };
  }
  if (!draftRes.notFound) {
    return { ok: false, status: draftRes.status, error: draftRes.error };
  }

  const publishedRes = await payloadGetPostById(postId, { draft: false, apiKey: editorKey });
  if (publishedRes.ok) {
    return { ok: true, doc: publishedRes.doc };
  }

  return { ok: false, status: publishedRes.status, error: publishedRes.error };
}

export async function loadApprovedBlogForChannelDrafts(
  postId: string,
): Promise<
  | { ok: true; draft: BlogApprovalDraftSource }
  | { ok: false; status: number; error: string }
> {
  const loaded = await loadPostDocument(postId);
  if (!loaded.ok) {
    const message =
      loaded.status === 404 ? 'Fant ikke blogginnlegget.' : loaded.error;
    return { ok: false, status: loaded.status, error: message };
  }

  const { doc } = loaded;
  const status = doc._status === 'published' ? 'published' : 'draft';
  if (
    !isBlogPostEligibleForChannelDrafts({
      status,
      reviewState: reviewState(doc),
    })
  ) {
    return {
      ok: false,
      status: 403,
      error: 'Blogginnlegget er ikke godkjent ennå.',
    };
  }

  const slug = typeof doc.slug === 'string' ? doc.slug.trim() : '';
  const title = typeof doc.title === 'string' ? doc.title.trim() : '';
  if (!slug || !title) {
    return {
      ok: false,
      status: 400,
      error: 'Godkjent blogginnlegg mangler tittel eller nettadresse.',
    };
  }

  const excerpt = typeof doc.excerpt === 'string' ? doc.excerpt : '';
  const bodyMarkdown = typeof doc.bodyMarkdown === 'string' ? doc.bodyMarkdown : '';
  const factReceipt =
    typeof doc.review?.factReceipt === 'string' ? doc.review.factReceipt : null;

  const publishedAt =
    typeof doc.publishedAt === 'string' && doc.publishedAt.trim() ? doc.publishedAt : null;

  return {
    ok: true,
    draft: {
      id: postId,
      slug,
      title,
      excerpt,
      bodyMarkdown,
      factReceipt,
      cmsStatus: status,
      publishedAt,
    },
  };
}