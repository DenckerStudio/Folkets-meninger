import { decodePayloadRelatedEntityIds } from '@/lib/cms/payload-related-ids';
import { payloadFetchList } from '@/lib/cms/payload-client';
import type { PayloadPost } from '@/lib/cms/types';
import { isCmsConfigured } from '@/lib/cms/payload-client';
import { getPublishedBlogPostBySlug } from '@/lib/blog/service';
import { revalidateBlogPublicCaches } from '@/lib/blog/revalidate-public';
import {
  matchPostUpdateEventToPost,
  type PostUpdateLinkContext,
} from '@/lib/blog/post-update-event-match';
import {
  buildBlogPostUpdateFactReceipt,
  factReceiptToCmsString,
} from '@/lib/blog/post-update-fact-receipt';
import { validateBlogPostUpdateForAutoPublish } from '@/lib/blog/post-update-validate';
import { cmsBlogOpsUpsertPostUpdate } from '@/lib/blog/post-update-cms';
import type { CreateBlogPostUpdateInput } from '@/lib/blog/ops-post-update-payload';
import { listPostUpdatesForOps } from '@/lib/blog/post-updates-read';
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
  return data.docs[0] ?? null;
}

export async function applyBlogPostUpdateFromOps(
  input: CreateBlogPostUpdateInput,
): Promise<ApplyBlogPostUpdateResult> {
  const post = await loadPublishedPayloadPostBySlug(input.slug);
  if (!post) {
    return {
      ok: false,
      status: 404,
      error: 'Fant ikke publisert innlegg med denne slug',
      slug: input.slug,
    };
  }

  const linkContext = postLinkContext(post);
  const match = matchPostUpdateEventToPost(input.eventBinding, linkContext);

  const validationReasons: string[] = [];
  if (!match.ok) {
    validationReasons.push(match.reason);
  }

  let autoPublish = false;
  let verifiedNumbers: string[] = [];
  let verifiedDates: string[] = [];

  if (match.ok) {
    const validation = validateBlogPostUpdateForAutoPublish({
      bodyMarkdown: input.bodyMarkdown,
      updateDate: input.updateDate,
      sources: input.sources,
      sourceCorpus: input.sourceCorpus,
      matchEvidence: match.evidence,
    });
    if (validation.ok) {
      autoPublish = true;
      verifiedNumbers = validation.verifiedNumbers;
      verifiedDates = validation.verifiedDates;
    } else {
      validationReasons.push(...validation.reasons);
    }
  } else if (!input.sourceCorpus.trim()) {
    validationReasons.push('Mangler source_corpus.');
  } else {
    const softValidation = validateBlogPostUpdateForAutoPublish({
      bodyMarkdown: input.bodyMarkdown,
      updateDate: input.updateDate,
      sources: input.sources,
      sourceCorpus: input.sourceCorpus,
      matchEvidence: null,
    });
    if (!softValidation.ok) {
      validationReasons.push(...softValidation.reasons);
    }
  }

  if (!match.ok && match.certainty === 'mismatch') {
    autoPublish = false;
  }

  const factReceipt = buildBlogPostUpdateFactReceipt({
    matchEvidence: match.ok
      ? match.evidence
      : {
          certainty: match.certainty,
          reason: match.reason,
          postSlug: input.slug,
          kind: input.eventBinding.kind,
        },
    sources: input.sources,
    verifiedNumbers,
    verifiedDates,
    autoPublish,
    validationReasons,
    missingCounterpart: input.missingCounterpart,
  });

  const cmsResult = await cmsBlogOpsUpsertPostUpdate({
    slug: input.slug,
    eventId: input.eventId,
    updateDate: input.updateDate,
    bodyMarkdown: input.bodyMarkdown,
    sources: input.sources,
    sourceCorpus: input.sourceCorpus,
    factReceipt: factReceiptToCmsString(factReceipt),
    matchEvidence: factReceipt.matchEvidence,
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
  const updatesByPost = await listPostUpdatesForOps(docs.map((doc) => String(doc.id)));

  const posts: OpsPublishedBlogPostRow[] = docs.map((post) => {
    const postId = String(post.id);
    const updates = updatesByPost.get(postId) ?? [];
    return {
      slug: post.slug,
      title: post.title,
      bodyMarkdown: post.bodyMarkdown ?? '',
      publishedAt: post.publishedAt ?? post.createdAt ?? null,
      sourceEvent: typeof post.sourceEvent === 'string' ? post.sourceEvent : null,
      relatedSakIds: decodePayloadRelatedEntityIds(post.relatedSakIds),
      relatedHoringIds: decodePayloadRelatedEntityIds(post.relatedHoringIds),
      sources: (post.sources ?? []).map((row) => ({ label: row.label, url: row.url })),
      updates: updates.map((row) => ({
        eventKey: row.eventKey,
        eventId: row.eventId,
        updateDate: row.updateDate,
        status: row._status === 'published' ? 'published' : 'draft',
        visibility: row.visibility === 'hidden' ? 'hidden' : 'visible',
        bodyMarkdown: row.bodyMarkdown,
      })),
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
  const post = await getPublishedBlogPostBySlug(slug);
  if (!post) return null;
  const { listVisibleBlogPostUpdatesForSlug } = await import('@/lib/blog/post-updates-read');
  const updates = await listVisibleBlogPostUpdatesForSlug(slug);
  return { post, updates };
}