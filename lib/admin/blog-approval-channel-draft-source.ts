import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';

export type BlogApprovalDraftSource = Pick<
  BlogDraftReviewItem,
  'id' | 'slug' | 'title' | 'excerpt' | 'bodyMarkdown' | 'factReceipt'
> & {
  cmsStatus: 'published' | 'draft';
  publishedAt: string | null;
};

export type BlogApprovalChannelAction = 'some' | 'shlink' | 'newsletter';