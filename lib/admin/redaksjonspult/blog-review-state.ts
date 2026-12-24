import { BLOG_DRAFT_EDIT_NOT_CONFIGURED_MESSAGE } from '@/lib/admin/blog-draft-edit-fields';
import { getCmsEditorKey } from '@/lib/cms/payload-client';
import { payloadPatchPost } from '@/lib/cms/payload-update';

const ALLOWED_REVIEW_STATES = new Set(['til_vurdering', 'ny', 'avvist']);

export type BlogReviewStatePatchResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

export async function patchBlogDraftReviewState(
  postId: string,
  state: string,
): Promise<BlogReviewStatePatchResult> {
  const trimmed = state.trim();
  if (!ALLOWED_REVIEW_STATES.has(trimmed)) {
    return { ok: false, status: 400, error: 'Ugyldig vurderingsstatus.' };
  }
  if (!getCmsEditorKey()) {
    return { ok: false, status: 503, error: BLOG_DRAFT_EDIT_NOT_CONFIGURED_MESSAGE };
  }
  const result = await payloadPatchPost(
    postId,
    { review: { state: trimmed } },
    getCmsEditorKey(),
    { draft: true },
  );
  if (!result.ok) {
    return { ok: false, status: result.status, error: result.error };
  }
  return { ok: true };
}