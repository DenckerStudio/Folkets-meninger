import { adminBlogPostUrl } from '@/lib/blog/urls';
import { ABOUT_BLOG_CATEGORY_SLUG } from '@/lib/blog/about-blog';
import { isMilestoneBlogSourceEvent } from '@/lib/blog/milestone-source-event';
import { getCmsEditorKey, getCmsAgentKey, payloadFetchList, isCmsConfigured } from '@/lib/cms/payload-client';
import type { PayloadCategory, PayloadPost } from '@/lib/cms/types';

export type AboutBlogPendingDraft = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  sourceEvent: string | null;
  isMilestone: boolean;
  reviewState: string | null;
  updatedAt: string | null;
  payloadAdminUrl: string | null;
};

const LIST_QUERY = {
  depth: 0,
  draft: true,
  'where[_status][equals]': 'draft',
  'where[review.state][in]': 'til_vurdering,ny',
} as const;

export function mapAboutBlogPendingDraft(post: PayloadPost): AboutBlogPendingDraft {
  const sourceEvent = post.sourceEvent?.trim() || null;
  return {
    id: String(post.id),
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    sourceEvent,
    isMilestone: isMilestoneBlogSourceEvent(sourceEvent),
    reviewState: post.review?.state ? String(post.review.state) : null,
    updatedAt: post.updatedAt ?? null,
    payloadAdminUrl: adminBlogPostUrl(String(post.id)),
  };
}

export async function resolveAboutBlogCategoryId(): Promise<number | string | null> {
  if (!isCmsConfigured()) return null;
  const categories = await payloadFetchList<PayloadCategory>('categories', {
    limit: 1,
    depth: 0,
    'where[slug][equals]': ABOUT_BLOG_CATEGORY_SLUG,
  });
  return categories.docs?.[0]?.id ?? null;
}

export async function listAboutBlogPendingDrafts(limit = 40): Promise<{
  drafts: AboutBlogPendingDraft[];
  cmsConfigured: boolean;
  lookupFailed: boolean;
}> {
  if (!isCmsConfigured()) {
    return { drafts: [], cmsConfigured: false, lookupFailed: false };
  }

  try {
    const categoryId = await resolveAboutBlogCategoryId();
    if (!categoryId) {
      return { drafts: [], cmsConfigured: true, lookupFailed: false };
    }

    const data = await payloadFetchList<PayloadPost>(
      'posts',
      {
        ...LIST_QUERY,
        limit,
        sort: '-updatedAt',
        'where[category][equals]': String(categoryId),
      },
      { apiKey: getCmsEditorKey() ?? getCmsAgentKey() ?? undefined, revalidate: 0, tags: ['about-blog-pending'] },
    );

    const drafts = (data?.docs ?? []).map(mapAboutBlogPendingDraft);
    return { drafts, cmsConfigured: true, lookupFailed: false };
  } catch (error) {
    console.error('[blog] kunne ikke lese ventende om-utkast', error);
    return { drafts: [], cmsConfigured: true, lookupFailed: true };
  }
}