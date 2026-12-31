import { decodePayloadRelatedEntityIds } from '@/lib/cms/payload-related-ids';
import { payloadFetchList } from '@/lib/cms/payload-client';
import type { PayloadPost } from '@/lib/cms/types';
import { isCmsConfigured } from '@/lib/cms/payload-client';
import { revalidateBlogPublicCaches } from '@/lib/blog/revalidate-public';
import type {
  PostUpdateReceiptEventKind,
  PostUpdateLinkContext,
} from '@/lib/blog/post-update-link-context';
import type { PostUpdateEventReference } from '@/lib/blog/post-update-event-reference';
import {
  buildBlogPostUpdateFactReceipt,
  factReceiptToCmsString,
} from '@/lib/blog/post-update-fact-receipt';
import { validateBlogPostUpdateForAutoPublish } from '@/lib/blog/post-update-validate';
import {
  cmsBlogOpsListPostUpdates,
  cmsBlogOpsUpsertPostUpdate,
  type CmsOpsPostUpdateRow,
} from '@/lib/blog/post-update-cms';
import type { CreateBlogPostUpdateInput } from '@/lib/blog/ops-post-update-payload';
import {
  verifyPostUpdateEventReference,
  type PostUpdateEventVerifyResult,
} from '@/lib/blog/post-update-event-verify';
import { adminBlogPostUrl } from '@/lib/blog/urls';

export type ApplyBlogPostUpdateResult =
  | {
      ok: true;
      slug: string;
      eventKey: string;
      published: boolean;
      created: boolean;
      skippedHidden: boolean;
      adminUrl: string | null;
    }
  | { ok: false; status: number; error: string; slug?: string };

export type ApplyBlogPostUpdateDeps = {
  verify?: typeof verifyPostUpdateEventReference;
  loadPublishedPost?: typeof loadPublishedPayloadPostBySlug;
  cmsUpsert?: typeof cmsBlogOpsUpsertPostUpdate;
};

function receiptKindFromReference(reference: PostUpdateEventReference): PostUpdateReceiptEventKind {
  if (reference.provider === 'external') return 'external';
  if (reference.kind === 'horing') return 'stortinget_horing';
  return 'stortinget_sak';
}

function postLinkContext(post: PayloadPost): PostUpdateLinkContext {
  return {
    slug: post.slug,
    sourceEvent: typeof post.sourceEvent === 'string' ? post.sourceEvent.trim() : null,
    relatedSakIds: decodePayloadRelatedEntityIds(post.relatedSakIds),
    relatedHoringIds: decodePayloadRelatedEntityIds(post.relatedHoringIds),
    postSourceUrls: (post.sources ?? []).map((row) => row.url).filter(Boolean),
  };
}

async function loadPublishedPayloadPostBySlug(slug: string): Promise<PayloadPost | null> {
  if (!isCmsConfigured()) return null;
  const data = await payloadFetchList<PayloadPost>(
    'posts',
    {
      limit: 1,
      depth: 0,
      'where[slug][equals]': slug,
      'where[_status][equals]': 'published',
    },
    { allowIsrCache: false, revalidate: 0 },
  );
  const post = data.docs[0];
  if (!post || post.sourceEvent !== undefined) return post ?? null;
  const id = String(post.id);
  const batch = await cmsBlogOpsListPostUpdates({ postIds: [id], page: 1, limit: 1 });
  if (!batch.ok) throw new Error(batch.error);
  return { ...post, sourceEvent: batch.sourceEvents[id] };
}

export async function applyBlogPostUpdateFromOps(
  input: CreateBlogPostUpdateInput,
  deps: ApplyBlogPostUpdateDeps = {},
): Promise<ApplyBlogPostUpdateResult> {
  const loadPost = deps.loadPublishedPost ?? loadPublishedPayloadPostBySlug;
  const verifyFn = deps.verify ?? verifyPostUpdateEventReference;
  const upsert = deps.cmsUpsert ?? cmsBlogOpsUpsertPostUpdate;

  const post = await loadPost(input.slug);
  if (!post) {
    return {
      ok: false,
      status: 404,
      error: 'Fant ikke publisert innlegg med denne slug',
      slug: input.slug,
    };
  }

  const linkContext = postLinkContext(post);
  const postPublishedAt = post.publishedAt ?? post.createdAt ?? null;

  const verify: PostUpdateEventVerifyResult = await verifyFn({
    reference: input.eventReference,
    post: linkContext,
    sourceCorpus: input.sourceCorpus,
    sourceUrls: input.sources.map((row) => row.url),
    bodyMarkdown: input.bodyMarkdown,
  });

  if (!verify.ok && verify.certainty === 'mismatch') {
    return {
      ok: false,
      status: 422,
      error: verify.reason,
      slug: input.slug,
    };
  }

  const eventVerifyEvidence = verify.ok ? verify.evidence : null;
  const eventOccurredAt = verify.ok ? (verify.evidence.eventOccurredAt ?? null) : null;

  const validationReasons: string[] = [];
  if (!verify.ok) {
    validationReasons.push(verify.reason);
  }

  let autoPublish = false;
  let verifiedNumbers: string[] = [];
  let verifiedDates: string[] = [];

  const validation = validateBlogPostUpdateForAutoPublish({
    bodyMarkdown: input.bodyMarkdown,
    updateDate: input.updateDate,
    postPublishedAt,
    sources: input.sources,
    sourceCorpus: input.sourceCorpus,
    eventReference: input.eventReference,
    eventVerifyEvidence,
    eventOccurredAt,
    voteVerification: input.voteVerification,
    missingCounterpart: input.missingCounterpart,
    bothSidesCovered: input.bothSidesCovered,
  });

  if (validation.ok) {
    autoPublish = true;
    verifiedNumbers = validation.verifiedNumbers;
    verifiedDates = validation.verifiedDates;
  } else {
    validationReasons.push(...validation.reasons);
    autoPublish = false;
  }

  const factReceipt = buildBlogPostUpdateFactReceipt({
    matchEvidence: verify.ok
      ? {
          kind: receiptKindFromReference(input.eventReference),
          certainty: 'certain' as const,
          postSlug: input.slug,
          matchedSakIds: linkContext.relatedSakIds,
          matchedHoringIds: linkContext.relatedHoringIds,
          matchedSourceEvent: linkContext.sourceEvent,
          notes: eventVerifyEvidence?.notes ?? [],
        }
      : {
          certainty: verify.certainty,
          reason: verify.reason,
          postSlug: input.slug,
          kind: receiptKindFromReference(input.eventReference),
        },
    eventVerifyEvidence,
    sources: input.sources,
    verifiedNumbers,
    verifiedDates,
    autoPublish,
    validationReasons,
    missingCounterpart: input.missingCounterpart,
  });

  const cmsResult = await upsert({
    slug: input.slug,
    eventId: input.eventId,
    updateDate: input.updateDate,
    bodyMarkdown: input.bodyMarkdown,
    sources: input.sources,
    sourceCorpus: input.sourceCorpus,
    factReceipt: factReceiptToCmsString(factReceipt),
    matchEvidence: eventVerifyEvidence ?? factReceipt.matchEvidence,
    publish: autoPublish,
  });

  if (!cmsResult.ok) {
    return { ok: false, status: cmsResult.status, error: cmsResult.error, slug: input.slug };
  }

  if (cmsResult.publish && cmsResult.visibility === 'visible' && !cmsResult.skippedHidden) {
    revalidateBlogPublicCaches(input.slug);
  }

  return {
    ok: true,
    slug: input.slug,
    eventKey: cmsResult.eventKey,
    published: cmsResult.publish && cmsResult.visibility === 'visible',
    created: cmsResult.created,
    skippedHidden: cmsResult.skippedHidden,
    adminUrl: cmsResult.id
      ? (() => {
          const base = process.env.CMS_URL?.replace(/\/+$/, '');
          return base
            ? `${base}/admin/collections/post-updates/${encodeURIComponent(cmsResult.id)}`
            : null;
        })()
      : adminBlogPostUrl(input.slug),
  };
}

export type OpsPublishedBlogPostRow = {
  slug: string;
  title: string;
  bodyMarkdown: string;
  publishedAt: string | null;
  sourceEvent: string | null;
  relatedSakIds: string[];
  relatedHoringIds: string[];
  sources: Array<{ label: string; url: string }>;
  updates: Array<{
    eventKey: string;
    eventId: string;
    updateDate: string;
    status: 'published' | 'draft';
    visibility: 'visible' | 'hidden';
    bodyMarkdown: string;
  }>;
};

async function listAllOpsPostUpdatesForPosts(postIds: string[]) {
  const sourceEvents: Record<string, string | null> = {};
  if (postIds.length === 0) {
    return { ok: true as const, docs: [], sourceEvents };
  }

  const all: CmsOpsPostUpdateRow[] = [];

  let page = 1;
  let totalPages = 1;
  do {
    const batch = await cmsBlogOpsListPostUpdates({ postIds, page, limit: 200 });
    if (!batch.ok) {
      return batch;
    }
    if (page === 1) Object.assign(sourceEvents, batch.sourceEvents);
    all.push(...batch.docs);
    totalPages = batch.totalPages;
    page += 1;
  } while (page <= totalPages);

  return { ok: true as const, docs: all, sourceEvents };
}

export async function listPublishedBlogPostsForOps(args: {
  page: number;
  limit: number;
}): Promise<
  | {
      ok: true;
      posts: OpsPublishedBlogPostRow[];
      page: number;
      totalPages: number;
      totalDocs: number;
    }
  | { ok: false; status: number; error: string }
> {
  if (!isCmsConfigured()) {
    return { ok: false, status: 503, error: 'CMS er ikke konfigurert' };
  }

  const data = await payloadFetchList<PayloadPost>(
    'posts',
    {
      depth: 0,
      limit: args.limit,
      page: args.page,
      sort: '-publishedAt',
      'where[_status][equals]': 'published',
    },
    { allowIsrCache: false, revalidate: 0 },
  );

  const docs = data.docs ?? [];
  const postIds = docs.map((doc) => String(doc.id));
  const updatesList = await listAllOpsPostUpdatesForPosts(postIds);
  if (!updatesList.ok) {
    return { ok: false, status: updatesList.status, error: updatesList.error };
  }

  const updatesByPost = new Map<string, OpsPublishedBlogPostRow['updates']>();
  for (const row of updatesList.docs) {
    const postId = String(row.postId);
    const bucket = updatesByPost.get(postId) ?? [];
    bucket.push({
      eventKey: row.eventKey,
      eventId: row.eventId,
      updateDate: row.updateDate,
      status: row.status,
      visibility: row.visibility,
      bodyMarkdown: row.bodyMarkdown,
    });
    updatesByPost.set(postId, bucket);
  }

  const posts: OpsPublishedBlogPostRow[] = docs.map((post) => {
    const postId = String(post.id);
    const updates = updatesByPost.get(postId) ?? [];
    return {
      slug: post.slug,
      title: post.title,
      bodyMarkdown: post.bodyMarkdown ?? '',
      publishedAt: post.publishedAt ?? post.createdAt ?? null,
      sourceEvent: updatesList.sourceEvents[postId] ?? post.sourceEvent ?? null,
      relatedSakIds: decodePayloadRelatedEntityIds(post.relatedSakIds),
      relatedHoringIds: decodePayloadRelatedEntityIds(post.relatedHoringIds),
      sources: (post.sources ?? []).map((row) => ({ label: row.label, url: row.url })),
      updates,
    };
  });

  return {
    ok: true,
    posts,
    page: data.page ?? args.page,
    totalPages: data.totalPages ?? 1,
    totalDocs: data.totalDocs ?? posts.length,
  };
}

export async function loadPublishedBlogPostWithUpdates(slug: string) {
  const { getPublishedBlogPostBySlug } = await import('@/lib/blog/service');
  const post = await getPublishedBlogPostBySlug(slug);
  if (!post) return null;
  const { listVisibleBlogPostUpdatesForSlug } = await import('@/lib/blog/post-updates-read');
  const updates = await listVisibleBlogPostUpdatesForSlug(slug);
  return { post, updates };
}