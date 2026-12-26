import { BLOG_DRAFT_EDIT_NOT_CONFIGURED_MESSAGE } from '@/lib/admin/blog-draft-edit-fields';
import { payloadPatchPost } from '@/lib/cms/payload-update';
import { getCmsEditorKey, payloadFetchList } from '@/lib/cms/payload-client';
import type { PayloadPost } from '@/lib/cms/types';
export type PublishScheduledBlogDraftsResult = {
  publishedCount: number;
  publishedIds: string[];
  skippedIds: string[];
};

export type PublishScheduledBlogDraftsDeps = {
  fetchList?: typeof payloadFetchList;
  patchPost?: typeof payloadPatchPost;
  editorKey?: string | null;
};

const SCHEDULE_LOOKBACK_MS = 48 * 60 * 60 * 1000;
const SCHEDULE_UPDATED_AT_SLACK_MS = 60_000;

function reviewState(post: PayloadPost): string {
  return post.review?.state ? String(post.review.state) : '';
}

export function isDueScheduledBlogDraft(post: PayloadPost, nowMs: number): boolean {
  if (post._status !== 'draft') return false;
  if (reviewState(post) !== 'godkjent') return false;
  const publishedMs = post.publishedAt ? Date.parse(post.publishedAt) : Number.NaN;
  if (Number.isNaN(publishedMs)) return false;
  if (publishedMs > nowMs) return false;
  if (publishedMs < nowMs - SCHEDULE_LOOKBACK_MS) return false;

  const updatedMs = post.updatedAt ? Date.parse(post.updatedAt) : Number.NaN;
  if (!Number.isNaN(updatedMs) && publishedMs < updatedMs - SCHEDULE_UPDATED_AT_SLACK_MS) {
    return false;
  }

  return true;
}

export function filterDueScheduledBlogDrafts(
  docs: PayloadPost[],
  nowMs = Date.now(),
): PayloadPost[] {
  return docs.filter((post) => isDueScheduledBlogDraft(post, nowMs));
}

export async function publishScheduledBlogDrafts(
  options: {
    nowMs?: number;
    dryRun?: boolean;
    deps?: PublishScheduledBlogDraftsDeps;
  } = {},
): Promise<PublishScheduledBlogDraftsResult> {
  const nowMs = options.nowMs ?? Date.now();
  const dryRun = options.dryRun === true;
  const nowIso = new Date(nowMs).toISOString();
  const deps = options.deps ?? {};

  const editorKey = deps.editorKey ?? getCmsEditorKey();
  if (!editorKey) {
    throw new Error(BLOG_DRAFT_EDIT_NOT_CONFIGURED_MESSAGE);
  }

  const fetchList = deps.fetchList ?? payloadFetchList;
  const patchPost = deps.patchPost ?? payloadPatchPost;

  const due: PayloadPost[] = [];
  let page = 1;
  const limit = 50;

  for (;;) {
    const data = await fetchList<PayloadPost>(
      'posts',
      {
        depth: 0,
        draft: true,
        limit,
        page,
        sort: 'publishedAt',
        'where[_status][equals]': 'draft',
        'where[review.state][equals]': 'godkjent',
        'where[publishedAt][exists]': 'true',
        'where[publishedAt][less_than_equal]': nowIso,
      },
      {
        revalidate: 0,
        tags: ['blog-publish-scheduled'],
        apiKey: editorKey,
      },
    );

    const docs = data?.docs ?? [];
    due.push(...filterDueScheduledBlogDrafts(docs, nowMs));

    if (!data?.hasNextPage) break;
    page += 1;
    if (page > 20) break;
  }

  const publishedIds: string[] = [];
  const skippedIds: string[] = [];

  for (const post of due) {
    const id = String(post.id);
    if (dryRun) {
      publishedIds.push(id);
      continue;
    }

    const patch = await patchPost(
      id,
      { _status: 'published', review: { state: 'godkjent' } },
      editorKey,
    );
    if (!patch.ok) {
      skippedIds.push(id);
      continue;
    }
    if (patch.doc._status !== 'published') {
      skippedIds.push(id);
      continue;
    }
    publishedIds.push(id);
  }

  return {
    publishedCount: publishedIds.length,
    publishedIds,
    skippedIds,
  };
}