import type { BlogArgumentMapSnapshot } from '@/lib/blog/argument-map';
import { parseBlogArgumentMapInput } from '@/lib/blog/argument-map';
import { isMilestoneBlogSourceEvent } from '@/lib/blog/milestone-source-event';
import { adminBlogPostUrl } from '@/lib/blog/urls';
import type { BlogDraftEditSaved } from '@/lib/admin/blog-draft-edit';
import { resolvePayloadCategorySlug } from '@/lib/admin/blog-review-category';
import { payloadPatchPost } from '@/lib/cms/payload-update';
import { payloadGetPostById } from '@/lib/cms/payload-get-post';
import { getCmsEditorKey, getCmsAgentKey, payloadFetchList } from '@/lib/cms/payload-client';
import type { PayloadPost } from '@/lib/cms/types';
import {validBlogReviewFirstPage} from './blog-review-page';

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
  options: { includeAvvist?: boolean; approvalQueueOnly?: boolean; requireVerifiedRead?: boolean } = {},
): Promise<BlogDraftReviewItem[]> {
  const reviewStates = options.approvalQueueOnly
    ? PENDING_REVIEW_STATES
    : options.includeAvvist
      ? PENDING_REVIEW_STATES_WITH_REJECTED
      : PENDING_REVIEW_STATES;

  const editorKey=getCmsEditorKey();
  if(options.requireVerifiedRead&&!editorKey)throw new Error('Redaksjonell CMS-lesetilgang mangler.');
  const data = await payloadFetchList<PayloadPost>(
    'posts',
    {
      ...BLOG_DRAFT_REVIEW_LIST_QUERY,
      limit,
      sort: '-updatedAt',
      ...PENDING_BLOG_DRAFT_QUERY,
      'where[review.state][in]': reviewStates,
    },
    { apiKey: editorKey ?? getCmsAgentKey() ?? undefined, revalidate: 0, tags: ['blog-admin-review'] },
  );

  if(options.requireVerifiedRead&&!validBlogReviewFirstPage(data,limit,reviewStates))throw new Error('Ufullstendig CMS-utkastliste.');
  if (!data?.docs?.length) return [];

  return filterBlogDraftReviewItems(data.docs.map(mapBlogDraftReviewItem), options);
}

async function loadExpiredBlogDraftPage(
  limit: number,
  page: number,
  includeAvvist: boolean,
  fetchList: typeof payloadFetchList = payloadFetchList,
  sort = '-expiredAt',
) {
  return fetchList<PayloadPost>(
    'posts',
    {
      ...BLOG_DRAFT_REVIEW_LIST_QUERY,
      limit,
      page,
      sort,
      'where[_status][equals]': 'draft',
      'where[review.state][in]': includeAvvist ? PENDING_REVIEW_STATES_WITH_REJECTED : PENDING_REVIEW_STATES,
      'where[expiredAt][exists]': 'true',
    },
    { apiKey: getCmsEditorKey() ?? getCmsAgentKey() ?? undefined, revalidate: 0, tags: ['blog-admin-review-expired'] },
  );
}

export async function listExpiredBlogDraftsForReview(
  limit = 30,
  options: { includeAvvist?: boolean } = {},
): Promise<BlogDraftReviewItem[]> {
  const data = await loadExpiredBlogDraftPage(limit, 1, Boolean(options.includeAvvist));
  return filterBlogDraftReviewItems((data.docs ?? []).map(mapBlogDraftReviewItem), options);
}

/** Complete bounded archive listing. Don't silently hide later CMS pages. */
export async function listExpiredBlogDraftsForQueue(
  options: { includeAvvist?: boolean; fetchList?: typeof payloadFetchList } = {},
): Promise<BlogDraftReviewItem[]> {
  const result: BlogDraftReviewItem[] = [];
  const ids = new Set<string>();
  let total: number | null = null;
  for (let page = 1; page <= 10; page += 1) {
    const data = await loadExpiredBlogDraftPage(50, page, Boolean(options.includeAvvist), options.fetchList, 'id');
    if (!Array.isArray(data.docs) || data.page !== page ||
        !Number.isSafeInteger(data.totalPages) || data.totalPages < 1 ||
        data.totalPages > 10 || data.hasNextPage !== (page < data.totalPages) ||
        !Number.isSafeInteger(data.totalDocs) || data.totalDocs < 0 || data.totalDocs > 500 ||
        (total !== null && total !== data.totalDocs) ||
        data.docs.length !== Math.max(0, Math.min(50, data.totalDocs - (page - 1) * 50))) {
      throw new Error('CMS-arkivet er ufullstendig; prøv igjen.');
    }
    total = data.totalDocs;
    for (const doc of data.docs) {
      if (!doc?.id || ids.has(String(doc.id)) || doc._status !== 'draft' || !doc.expiredAt) {
        throw new Error('CMS-arkivet inneholder uventede rader; prøv igjen.');
      }
      ids.add(String(doc.id));
      result.push(mapBlogDraftReviewItem(doc));
    }
    if (!data.hasNextPage) return filterBlogDraftReviewItems(result, options);
  }
  throw new Error('CMS-arkivet er ufullstendig; prøv igjen.');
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

export async function restoreExpiredBlogDraft(
  postId: string,
  expectedAt?: string,
  deps: { editorKey?: string | null; getPost?: typeof payloadGetPostById; patchPost?: typeof payloadPatchPost; now?: () => string } = {},
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const key = deps.editorKey === undefined ? getCmsEditorKey() : deps.editorKey;
  if (!key) return { ok: false, status: 503, error: 'Bloggredaktørtilgang mangler.' };
  const loaded = await (deps.getPost ?? payloadGetPostById)(postId, { draft: true, apiKey: key });
  if (!loaded.ok) return loaded;
  const post = loaded.doc;
  if (String(post.id) !== postId || post._status !== 'draft' || !post.expiredAt ||
      (post.review?.state !== 'ny' && post.review?.state !== 'til_vurdering')) {
    return { ok: false, status: 409, error: 'Bare utløpte, ikke-avviste bloggutkast kan gjenopprettes.' };
  }
  if (expectedAt && post.updatedAt !== expectedAt) {
    return { ok: false, status: 409, error: 'Utkastet er endret. Last køen på nytt.' };
  }
  const restoredAt = (deps.now ?? (() => new Date().toISOString()))();
  const saved = await (deps.patchPost ?? payloadPatchPost)(postId, {
    _status: 'draft',
    expiredAt: null,
    restoredAt,
    review: { ...post.review, state: 'til_vurdering' },
  }, key, { draft: true });
  if (!saved.ok) return saved;
  if (saved.doc._status !== 'draft' || saved.doc.expiredAt !== null || saved.doc.review?.state !== 'til_vurdering' ||
      Date.parse(saved.doc.restoredAt ?? '') !== Date.parse(restoredAt)) {
    return { ok: false, status: 502, error: 'CMS bekreftet ikke gjenoppretting. Last køen på nytt.' };
  }
  return { ok: true };
}
