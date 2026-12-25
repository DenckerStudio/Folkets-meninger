'use client';

import Link from 'next/link';
import { AboutBlogSuggestionsPanel } from '@/components/admin/about-blog-suggestions-panel';
import { godkjenningHref } from '@/lib/admin/hub-routes';

export function AboutBlogAdminPanels(_props: { publicCategoryHref: string }) {
  return (
    <div className="space-y-6">
      <AboutBlogSuggestionsPanel />
      <p className="text-sm text-muted-foreground">
        Utkast til godkjenning ligger i{' '}
        <Link href={godkjenningHref('om-folkets-meninger')} className="text-brand hover:underline">
          utkastkøen under Om Folkets Meninger
        </Link>
        .
      </p>
    </div>
  );
}