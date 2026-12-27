import { payloadFetchList } from '@/lib/cms/payload-client';
import type { PayloadPostUpdate } from '@/lib/cms/types';
import type { BlogPostUpdatePublic } from '@/lib/blog/post-update-display';
import { logBloggCmsReadFailure } from '@/lib/blog/cms-read-log';

const READ_CACHE = { allowIsrCache: true, revalidate: 3600 } as const;

function mapPayloadPostUpdate(doc: PayloadPostUpdate): BlogPostUpdatePublic | null {
  if (doc._status !== 'published') return null;
  if (doc.visibility === 'hidden') return null;
  const body = doc.bodyMarkdown?.trim();
  const updateDate = doc.updateDate?.trim();
  if (!body || !updateDate) return null;
  return {
    updateDate,
    bodyMarkdown: body,
    publishedAt: doc.publishedAt ?? doc.updatedAt ?? updateDate,
  };
}

export async function listVisibleBlogPostUpdatesForSlug(
  slug: string,
): Promise<BlogPostUpdatePublic[]> {
  try {
    const postLookup = await payloadFetchList<{ id: string }>(
      'posts',
      {
        limit: 1,
        depth: 0,
        'where[slug][equals]': slug,
        'where[_status][equals]': 'published',
      },
      READ_CACHE,
    );
    const postId = postLookup.docs[0]?.id;
    if (!postId) return [];

    const data = await payloadFetchList<PayloadPostUpdate>(
      'post-updates',
      {
        limit: 50,
        depth: 0,
        sort: '-updateDate',
        'where[post][equals]': postId,
        'where[_status][equals]': 'published',
        'where[visibility][equals]': 'visible',
      },
      READ_CACHE,
    );

    return (data.docs ?? [])
      .map(mapPayloadPostUpdate)
      .filter((row): row is BlogPostUpdatePublic => Boolean(row));
  } catch (error) {
    logBloggCmsReadFailure('loader', error);
    return [];
  }
}

export async function listPostUpdatesForOps(postIds: string[]): Promise<Map<string, PayloadPostUpdate[]>> {
  const byPost = new Map<string, PayloadPostUpdate[]>();
  if (postIds.length === 0) return byPost;

  const allowed = new Set(postIds.map((id) => String(id)));

  try {
    const data = await payloadFetchList<PayloadPostUpdate>(
      'post-updates',
      {
        limit: 500,
        depth: 0,
        sort: '-updateDate',
      },
      { allowIsrCache: false, revalidate: 0 },
    );

    for (const doc of data.docs ?? []) {
      const postField = doc.post;
      const postId = typeof postField === 'string' ? postField : postField?.id;
      if (!postId) continue;
      const key = String(postId);
      if (!allowed.has(key)) continue;
      const bucket = byPost.get(key) ?? [];
      bucket.push(doc);
      byPost.set(key, bucket);
    }
  } catch (error) {
    logBloggCmsReadFailure('list', error);
  }

  return byPost;
}