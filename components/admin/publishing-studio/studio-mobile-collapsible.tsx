'use client';

import { ChevronDown } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { useIsBelowLg } from '@/hooks/use-below-lg';
import { cn } from '@/lib/utils';

type Props = {
  title: string;
  count?: number | null;
  defaultOpen?: boolean;
  className?: string;
  children: ReactNode;
  testId?: string;
};

export function StudioMobileCollapsible({
  title,
  count,
  defaultOpen = false,
  className,
  children,
  testId,
}: Props) {
  const belowLg = useIsBelowLg();
  const [open, setOpen] = useState(defaultOpen);
  const headingId = useId();

  if (!belowLg) {
    return <div className={className}>{children}</div>;
  }

  return (
    <section
      className={cn('rounded-xl border border-border bg-muted/20', className)}
      data-testid={testId}
      aria-labelledby={headingId}
    >
      <button
        type="button"
        id={headingId}
        className="flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm font-semibold text-foreground"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="min-w-0">
          {title}
          {typeof count === 'number' ? (
            <span className="ml-1.5 font-normal text-muted-foreground">({count})</span>
          ) : null}
        </span>
        <ChevronDown
          className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
          aria-hidden
        />
      </button>
      {open ? <div className="border-t border-border px-3 pb-3 pt-2">{children}</div> : null}
    </section>
  );
}