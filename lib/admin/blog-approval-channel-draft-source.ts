import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';

export type BlogApprovalDraftSource = Pick<
  BlogDraftReviewItem,
  'id' | 'slug' | 'title' | 'excerpt' | 'bodyMarkdown' | 'factReceipt'
> & {
  /** Satt ved server-lasting (CMS); ikke nødvendig i klientpanel. */
  cmsStatus?: 'published' | 'draft';
  publishedAt?: string | null;
};

export type BlogApprovalChannelAction = 'some' | 'shlink' | 'newsletter';