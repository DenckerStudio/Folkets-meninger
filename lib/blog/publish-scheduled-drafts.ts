import { payloadPatchPost } from '@/lib/cms/payload-update';
import { getCmsAgentKey, payloadFetchList } from '@/lib/cms/payload-client';
import type { PayloadPost } from '@/lib/cms/types';

export type PublishScheduledBlogDraftsResult = {
  publishedCount: number;
  publishedIds: string[];
  skippedIds: string[];
};

function reviewState(post: PayloadPost): string {
  return post.review?.state ? String(post.review.state) : '';
}

function isDueScheduledDraft(post: PayloadPost, nowMs: number): boolean {
  if (post._status !== 'draft') return false;
  if (reviewState(post) !== 'godkjent') return false;
  const publishedMs = post.publishedAt ? Date.parse(post.publishedAt) : Number.NaN;
  if (Number.isNaN(publishedMs)) return false;
  return publishedMs <= nowMs;
}

export function filterDueScheduledBlogDrafts(
  docs: PayloadPost[],
  nowMs = Date.now(),
): PayloadPost[] {
  return docs.filter((post) => isDueScheduledDraft(post, nowMs));
}

export async function publishScheduledBlogDrafts(options: {
  nowMs?: number;
  dryRun?: boolean;
} = {}): Promise<PublishScheduledBlogDraftsResult> {
  const nowMs = options.nowMs ?? Date.now();
  const dryRun = options.dryRun === true;
  const nowIso = new Date(nowMs).toISOString();

  if (!getCmsAgentKey()) {
    throw new Error('CMS er ikke konfigurert');
  }

  const due: PayloadPost[] = [];
  let page = 1;
  const limit = 50;

  for (;;) {
    const data = await payloadFetchList<PayloadPost>(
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
        apiKey: getCmsAgentKey() ?? undefined,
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

    const patch = await payloadPatchPost(id, { _status: 'published' });
    if (!patch.ok) {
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