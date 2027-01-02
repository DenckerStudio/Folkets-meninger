'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { ShortLinkCopyButton } from '@/components/admin/publishing-studio/short-link-copy-button';
import { PUBLIC_APP_URL, routes } from '@/lib/routes';

/** Existing Shlink action, shared between the canonical Blogg tab and fixtures. */
export function BlogStudioShortLinkPanel() {
  const [blogUrl, setBlogUrl] = useState(`${PUBLIC_APP_URL}${routes.blogg}`);
  return (
    <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
      <p className="text-sm font-medium text-foreground">Kortlenke til blogginnlegg</p>
      <p className="text-xs text-muted-foreground">
        Lim inn publisert eller planlagt artikkel-URL — Shlink bruker samme domene som før.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1 space-y-1">
          <label htmlFor="blog-short-link-url" className="text-sm font-medium text-foreground">Artikkel-URL</label>
          <Input id="blog-short-link-url" value={blogUrl} onChange={(event) => setBlogUrl(event.target.value)} className="min-h-11" />
        </div>
        <ShortLinkCopyButton longUrl={blogUrl} tags={['blogg', 'publiseringsstudio']} />
      </div>
    </div>
  );
}
