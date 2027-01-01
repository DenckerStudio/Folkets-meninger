import React, { type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Compact accessible disclosure for secondary page content. No animation is needed to read its children. */
export function QuietDisclosure({ title, children, className }: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <details className={cn('group/disclosure rounded-xl border border-border bg-card/60', className)}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium text-foreground hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-safe:transition-colors [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground group-open/disclosure:rotate-180 motion-safe:transition-transform motion-safe:duration-150" />
      </summary>
      <div className="space-y-5 border-t border-border px-4 py-4">{children}</div>
    </details>
  );
}
