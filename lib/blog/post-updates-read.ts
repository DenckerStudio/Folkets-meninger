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
  const sources = (doc.sources ?? [])
    .map((row) => ({
      label: typeof row.label === 'string' ? row.label.trim() : '',
      url: typeof row.url === 'string' ? row.url.trim() : '',
    }))
    .filter((row) => row.label && row.url);
  return {
    updateDate: updateDate.slice(0, 10),
    bodyMarkdown: body,
    publishedAt: doc.publishedAt ?? doc.updatedAt ?? updateDate,
    sources,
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

    try {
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
      // CMS uten migrert post-updates-samling (404/5xx): vis artikkelen uten live-oppdateringer.
      logBloggCmsReadFailure('loader', error);
      return [];
    }
  } catch (error) {
    logBloggCmsReadFailure('loader', error);
    return [];
  }
}