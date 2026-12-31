import type { BlogArgumentMapSnapshot } from '@/lib/blog/argument-map';
import { parseBlogArgumentMapInput } from '@/lib/blog/argument-map';
import { isMilestoneBlogSourceEvent } from '@/lib/blog/milestone-source-event';
import { adminBlogPostUrl } from '@/lib/blog/urls';
import type { BlogDraftEditSaved } from '@/lib/admin/blog-draft-edit';
import { resolvePayloadCategorySlug } from '@/lib/admin/blog-review-category';
import { payloadPatchPost } from '@/lib/cms/payload-update';
import { getCmsEditorKey, getCmsAgentKey, payloadFetchList } from '@/lib/cms/payload-client';
import type { PayloadPost } from '@/lib/cms/types';

export type BlogDraftReviewItem = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  bodyMarkdown: string;
  sources: Array<{ label: string; url: string }>;
  reviewState: string | null;
  factReceipt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  expiredAt: string | null;
  restoredAt: string | null;
  payloadAdminUrl: string | null;
  categorySlug: string | null;
  argumentMap: BlogArgumentMapSnapshot | null;
  isMilestone: boolean;
  interestScore?: number;
  interestRationale?: string;
  interestAiUsed?: boolean;
};

/** Query flags for admin review lists — always read Payload draft versions. */
export const BLOG_DRAFT_REVIEW_LIST_QUERY = {
  depth: 0,
  draft: true,
} as const;

function mapBlogDraftReviewItem(post: PayloadPost): BlogDraftReviewItem {
  return {
    id: String(post.id),
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    bodyMarkdown: post.bodyMarkdown ?? '',
    sources: (post.sources ?? [])
      .map((row) => {
        const label = typeof row.label === 'string' ? row.label.trim() : '';
        const url = typeof row.url === 'string' ? row.url.trim() : '';
        if (!label || !url) return null;
        return { label, url };
      })
      .filter((row): row is { label: string; url: string } => row !== null),
    reviewState: post.review?.state ? String(post.review.state) : null,
    factReceipt:
      typeof post.review?.factReceipt === 'string' && post.review.factReceipt.trim()
        ? post.review.factReceipt.trim()
        : null,
    createdAt: post.createdAt ?? null,
    updatedAt: post.updatedAt ?? null,
    expiredAt: post.expiredAt ?? null,
    restoredAt: post.restoredAt ?? null,
    payloadAdminUrl: adminBlogPostUrl(String(post.id)),
    categorySlug: resolvePayloadCategorySlug(post.category),
    argumentMap: (() => {
      const parsed = parseBlogArgumentMapInput(post.argumentMap);
      return parsed.ok ? parsed.snapshot : null;
    })(),
    isMilestone: isMilestoneBlogSourceEvent(post.sourceEvent?.trim() || null),
    interestScore:
      typeof post.review?.interestScore === 'number' && Number.isFinite(post.review.interestScore)
        ? Math.trunc(post.review.interestScore)
        : undefined,
    interestRationale:
      typeof post.review?.interestRationale === 'string' && post.review.interestRationale.trim()
        ? post.review.interestRationale.trim()
        : undefined,
    interestAiUsed:
      post.review?.interestAiUsed === true
        ? true
        : post.review?.interestAiUsed === false
          ? false
          : undefined,
  };
}

export const BLOG_REVIEW_REJECTED_STATE = 'avvist';

const PENDING_REVIEW_STATES = 'til_vurdering,ny';
const PENDING_REVIEW_STATES_WITH_REJECTED = 'til_vurdering,ny,avvist';

const PENDING_BLOG_DRAFT_QUERY = {
  'where[_status][equals]': 'draft',
  'where[expiredAt][exists]': 'false',
} as const;

export function filterBlogDraftReviewItems(
  drafts: BlogDraftReviewItem[],
  options: { includeAvvist?: boolean } = {},
): BlogDraftReviewItem[] {
  if (options.includeAvvist) return drafts;
  return drafts.filter((row) => row.reviewState !== BLOG_REVIEW_REJECTED_STATE);
}

export async function listBlogDraftsForReview(
  limit = 30,
  options: { includeAvvist?: boolean; approvalQueueOnly?: boolean } = {},
): Promise<BlogDraftReviewItem[]> {
  const reviewStates = options.approvalQueueOnly
    ? 'til_vurdering'
    : options.includeAvvist
      ? PENDING_REVIEW_STATES_WITH_REJECTED
      : PENDING_REVIEW_STATES;

  const data = await payloadFetchList<PayloadPost>(
    'posts',
    {
      ...BLOG_DRAFT_REVIEW_LIST_QUERY,
      limit,
      sort: '-updatedAt',
      ...PENDING_BLOG_DRAFT_QUERY,
      'where[review.state][in]': reviewStates,
    },
    { apiKey: getCmsEditorKey() ?? getCmsAgentKey() ?? undefined, revalidate: 0, tags: ['blog-admin-review'] },
  );

  if (!data?.docs?.length) return [];

  return filterBlogDraftReviewItems(data.docs.map(mapBlogDraftReviewItem), options);
}

export async function listExpiredBlogDraftsForReview(
  limit = 30,
  options: { includeAvvist?: boolean } = {},
): Promise<BlogDraftReviewItem[]> {
  const reviewStates = options.includeAvvist
    ? PENDING_REVIEW_STATES_WITH_REJECTED
    : PENDING_REVIEW_STATES;

  const data = await payloadFetchList<PayloadPost>(
    'posts',
    {
      ...BLOG_DRAFT_REVIEW_LIST_QUERY,
      limit,
      sort: '-expiredAt',
      'where[_status][equals]': 'draft',
      'where[review.state][in]': reviewStates,
      'where[expiredAt][exists]': 'true',
    },
    { apiKey: getCmsEditorKey() ?? getCmsAgentKey() ?? undefined, revalidate: 0, tags: ['blog-admin-review-expired'] },
  );

  if (!data?.docs?.length) return [];

  return filterBlogDraftReviewItems(data.docs.map(mapBlogDraftReviewItem), options);
}

export function mergeBlogDraftReviewItemAfterEdit(
  drafts: BlogDraftReviewItem[],
  saved: BlogDraftEditSaved,
): BlogDraftReviewItem[] {
  return drafts.map((row) =>
    row.id === saved.id
      ? {
          ...row,
          title: saved.title,
          excerpt: saved.excerpt,
          bodyMarkdown: saved.bodyMarkdown,
          sources: saved.sources,
          updatedAt: saved.updatedAt ?? row.updatedAt,
        }
      : row,
  );
}

export function blogDraftReviewItemForReopen(
  drafts: BlogDraftReviewItem[],
  draftId: string,
): BlogDraftReviewItem | null {
  return drafts.find((row) => row.id === draftId) ?? null;
}

export async function restoreExpiredBlogDraft(postId: string): Promise<void> {
  const result = await payloadPatchPost(postId, {
    expiredAt: null,
    restoredAt: new Date().toISOString(),
  });
  if (!result.ok) {
    throw new Error(result.error);
  }
}
