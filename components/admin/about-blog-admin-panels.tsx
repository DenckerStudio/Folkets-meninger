'use client';

import { AboutBlogPendingPanel } from '@/components/admin/about-blog-pending-panel';
import { AboutBlogSuggestionsPanel } from '@/components/admin/about-blog-suggestions-panel';

export function AboutBlogAdminPanels({ publicCategoryHref }: { publicCategoryHref: string }) {
  return (
    <div className="space-y-6">
      <AboutBlogPendingPanel publicCategoryHref={publicCategoryHref} />
      <AboutBlogSuggestionsPanel />
    </div>
  );
}