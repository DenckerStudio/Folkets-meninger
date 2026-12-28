import { BLOG_DRAFT_EDIT_NOT_CONFIGURED_MESSAGE } from '@/lib/admin/blog-draft-edit-fields';
import { validateFutureCalendarAt } from '@/lib/admin/redaksjonell-kalender/validate-future-schedule';
import { resolveBlueskyTextOnAdminPublish } from '@/lib/blog/bluesky-draft';
import { defaultShareOnBlueskyOnPublish } from '@/lib/blog/milestone-source-event';
import { payloadGetPostById } from '@/lib/cms/payload-get-post';
import { getCmsEditorKey } from '@/lib/cms/payload-client';
import { payloadPatchPost, type PayloadPatchPostResult } from '@/lib/cms/payload-update';
import type { PayloadPost } from '@/lib/cms/types';
import type { ContentFeedbackVerdict } from '@/lib/content-feedback/types';

export type BlogDraftPayloadVerdictResult =
  | { ok: true; slug: string; idempotent: boolean }
  | { ok: false; status: number; error: string };

export type BlogDraftPayloadVerdictDeps = {
  getPost?: typeof payloadGetPostById;
  patchPost?: typeof payloadPatchPost;
  editorKey?: string | null;
};

export type BlogDraftApproveOptions = {
  shareOnBluesky?: boolean;
};

function cmsErrorMessage(result: { status: number; error: string }): string {
  if (result.status === 503) {
    return BLOG_DRAFT_EDIT_NOT_CONFIGURED_MESSAGE;
  }
  if (result.error === 'Kunne ikke nå CMS') {
    return 'Kunne ikke nå blogg-CMS. Prøv igjen om litt.';
  }
  if (result.status === 404) {
    return result.error;
  }
  if (result.error.startsWith('CMS returnerte HTTP')) {
    return `Blogg-CMS avviste forespørselen (${result.error.replace('CMS returnerte ', '')}).`;
  }
  return result.error;
}

function reviewState(post: PayloadPost): string {
  return post.review?.state ? String(post.review.state) : 'ny';
}

function isApproveIdempotent(post: PayloadPost): boolean {
  return post._status === 'published' && reviewState(post) === 'godkjent';
}

function isScheduleIdempotent(post: PayloadPost, publishedAtIso: string): boolean {
  if (post._status !== 'draft' || reviewState(post) !== 'godkjent') return false;
  const wanted = Date.parse(publishedAtIso);
  const current = post.publishedAt ? Date.parse(post.publishedAt) : Number.NaN;
  if (Number.isNaN(wanted) || Number.isNaN(current)) return false;
  return Math.abs(wanted - current) < 1000;
}

function isCalendarDateRescheduleIdempotent(post: PayloadPost, publishedAtIso: string): boolean {
  const wanted = Date.parse(publishedAtIso);
  const current = post.publishedAt ? Date.parse(post.publishedAt) : Number.NaN;
  if (Number.isNaN(wanted) || Number.isNaN(current)) return false;
  return Math.abs(wanted - current) < 1000;
}

function isRejectIdempotent(post: PayloadPost): boolean {
  return post._status !== 'published' && reviewState(post) === 'avvist';
}

async function loadDraftPost(
  postId: string,
  deps: BlogDraftPayloadVerdictDeps,
): Promise<{ ok: true; doc: PayloadPost } | { ok: false; status: number; error: string }> {
  const getPost = deps.getPost ?? payloadGetPostById;
  const editorKey = deps.editorKey ?? getCmsEditorKey();

  const draftRes = await getPost(postId, { draft: true, apiKey: editorKey });
  if (draftRes.ok) {
    return { ok: true, doc: draftRes.doc };
  }
  if (!draftRes.notFound) {
    return { ok: false, status: draftRes.status, error: cmsErrorMessage(draftRes) };
  }

  const publishedRes = await getPost(postId, { draft: false, apiKey: editorKey });
  if (publishedRes.ok) {
    return { ok: true, doc: publishedRes.doc };
  }

  return { ok: false, status: publishedRes.status, error: cmsErrorMessage(publishedRes) };
}

async function patchPost(
  postId: string,
  body: Record<string, unknown>,
  deps: BlogDraftPayloadVerdictDeps,
  options?: { draft?: boolean },
): Promise<PayloadPatchPostResult> {
  const patchPostFn = deps.patchPost ?? payloadPatchPost;
  const editorKey = deps.editorKey ?? getCmsEditorKey();
  return patchPostFn(postId, body, editorKey, options);
}

export async function applyBlogDraftPayloadVerdict(
  postId: string,
  verdict: ContentFeedbackVerdict,
  deps: BlogDraftPayloadVerdictDeps = {},
  approveOptions?: BlogDraftApproveOptions,
): Promise<BlogDraftPayloadVerdictResult> {
  if (!getCmsEditorKey() && !deps.editorKey) {
    return { ok: false, status: 503, error: BLOG_DRAFT_EDIT_NOT_CONFIGURED_MESSAGE };
  }

  const loaded = await loadDraftPost(postId, deps);
  if (!loaded.ok) {
    return loaded;
  }

  const { doc } = loaded;
  const slug = doc.slug;

  if (verdict === 'approve') {
    if (isApproveIdempotent(doc)) {
      return { ok: true, slug, idempotent: true };
    }

    const shareOnBluesky =
      approveOptions?.shareOnBluesky ?? defaultShareOnBlueskyOnPublish(doc.sourceEvent);
    const blueskyText = resolveBlueskyTextOnAdminPublish(
      doc.excerpt,
      doc.social?.blueskyText,
      shareOnBluesky,
    );

    const patch = await patchPost(
      postId,
      {
        _status: 'published',
        review: { state: 'godkjent' },
        social: { blueskyText },
      },
      deps,
    );
    if (!patch.ok) {
      return { ok: false, status: patch.status, error: cmsErrorMessage(patch) };
    }
    return { ok: true, slug: patch.doc.slug || slug, idempotent: false };
  }

  if (verdict === 'reject') {
    if (isRejectIdempotent(doc)) {
      return { ok: true, slug, idempotent: true };
    }

    const patchBody: Record<string, unknown> = {
      review: { state: 'avvist' },
    };
    if (doc._status === 'published') {
      patchBody._status = 'draft';
    }

    const patch = await patchPost(postId, patchBody, deps);
    if (!patch.ok) {
      return { ok: false, status: patch.status, error: cmsErrorMessage(patch) };
    }
    return { ok: true, slug: patch.doc.slug || slug, idempotent: false };
  }

  return { ok: false, status: 400, error: 'Ugyldig dom for bloggutkast.' };
}

/** Kun flytt planlagt `publishedAt` — endrer ikke `review.state` (ingen godkjenning). */
export async function rescheduleBlogDraftPublishedAtOnly(
  postId: string,
  publishedAtIso: string,
  deps: BlogDraftPayloadVerdictDeps = {},
): Promise<BlogDraftPayloadVerdictResult> {
  if (!getCmsEditorKey() && !deps.editorKey) {
    return { ok: false, status: 503, error: BLOG_DRAFT_EDIT_NOT_CONFIGURED_MESSAGE };
  }

  const publishedMs = Date.parse(publishedAtIso);
  if (Number.isNaN(publishedMs)) {
    return { ok: false, status: 400, error: 'Ugyldig planlagt tidspunkt.' };
  }
  const future = validateFutureCalendarAt(publishedAtIso);
  if (!future.ok) {
    return { ok: false, status: 400, error: future.error };
  }

  const loaded = await loadDraftPost(postId, deps);
  if (!loaded.ok) {
    return loaded;
  }

  const { doc } = loaded;
  const slug = doc.slug;

  if (isCalendarDateRescheduleIdempotent(doc, publishedAtIso)) {
    return { ok: true, slug, idempotent: true };
  }

  if (doc._status === 'published') {
    return {
      ok: false,
      status: 409,
      error: 'Innlegget er allerede publisert. Kan ikke endre planlagt dato.',
    };
  }

  const reviewPatch =
    doc.review && typeof doc.review === 'object'
      ? doc.review
      : { state: reviewState(doc) };

  const patch = await patchPost(
    postId,
    {
      _status: 'draft',
      review: reviewPatch,
      publishedAt: new Date(publishedMs).toISOString(),
    },
    deps,
    { draft: true },
  );
  if (!patch.ok) {
    return { ok: false, status: patch.status, error: cmsErrorMessage(patch) };
  }
  return { ok: true, slug: patch.doc.slug || slug, idempotent: false };
}

export async function scheduleBlogDraftPayload(
  postId: string,
  publishedAtIso: string,
  deps: BlogDraftPayloadVerdictDeps = {},
): Promise<BlogDraftPayloadVerdictResult> {
  if (!getCmsEditorKey() && !deps.editorKey) {
    return { ok: false, status: 503, error: BLOG_DRAFT_EDIT_NOT_CONFIGURED_MESSAGE };
  }

  const publishedMs = Date.parse(publishedAtIso);
  if (Number.isNaN(publishedMs)) {
    return { ok: false, status: 400, error: 'Ugyldig planlagt tidspunkt.' };
  }
  if (publishedMs <= Date.now()) {
    return {
      ok: false,
      status: 400,
      error: 'Planlagt tidspunkt må ligge i fremtiden. Bruk «Publiser nå» for umiddelbar publisering.',
    };
  }

  const loaded = await loadDraftPost(postId, deps);
  if (!loaded.ok) {
    return loaded;
  }

  const { doc } = loaded;
  const slug = doc.slug;

  if (isScheduleIdempotent(doc, publishedAtIso)) {
    return { ok: true, slug, idempotent: true };
  }

  if (doc._status === 'published') {
    return {
      ok: false,
      status: 409,
      error: 'Utkastet er allerede publisert. Kan ikke planlegge på nytt.',
    };
  }

  const patch = await patchPost(
    postId,
    {
      _status: 'draft',
      review: { state: 'godkjent' },
      publishedAt: new Date(publishedMs).toISOString(),
    },
    deps,
    { draft: true },
  );
  if (!patch.ok) {
    return { ok: false, status: patch.status, error: cmsErrorMessage(patch) };
  }
  return { ok: true, slug: patch.doc.slug || slug, idempotent: false };
}