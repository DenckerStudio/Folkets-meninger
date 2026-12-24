import type { ReactNode } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

export function FrontpageSection({
  id,
  eyebrow,
  title,
  description,
  children,
  className,
}: {
  id: string;
  eyebrow?: string;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={cn('space-y-6', className)}>
      <div className="space-y-2">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{eyebrow}</p>
        ) : null}
        <h2 id={id} className="text-balance text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {title}
        </h2>
        {description ? <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function FrontpageEmptyState({
  children,
  action,
}: {
  children: string;
  action?: { href: string; label: string };
}) {
  return (
    <div
      className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center"
      role="status"
    >
      <p className="text-sm text-muted-foreground">{children}</p>
      {action ? (
        <Link
          href={action.href}
          className={cn(
            focusRing,
            'mt-4 inline-flex min-h-11 items-center justify-center rounded-full px-4 text-sm font-semibold text-brand hover:underline',
          )}
        >
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

export { focusRing as frontpageFocusRing };