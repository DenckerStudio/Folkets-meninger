'use client';

import Link from 'next/link';
import { WebStackedEmptyState } from '@/components/motion/web/web-stacked-empty-state';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { frontpageFocusRing } from '@/components/frontpage/frontpage-section-shared';

export function FrontpageEmptyState({
  children,
  action,
  title,
}: {
  children: string;
  action?: { href: string; label: string };
  /** Omit for copy-only empty states; use «Kunne ikke laste» on fetch errors, not «Ingen treff». */
  title?: string;
}) {
  return (
    <div
      className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 sm:px-6"
      role="status"
    >
      <WebStackedEmptyState
        title={title}
        description={children}
        actions={
          action ? (
            <Button
              nativeButton={false}
              className={cn(frontpageFocusRing, 'min-h-11 rounded-full')}
              render={<Link href={action.href}>{action.label}</Link>}
            />
          ) : null
        }
      />
    </div>
  );
}