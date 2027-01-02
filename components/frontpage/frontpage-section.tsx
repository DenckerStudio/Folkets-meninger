import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export { FrontpageEmptyState } from '@/components/frontpage/frontpage-empty-state';
export { frontpageFocusRing } from '@/components/frontpage/frontpage-section-shared';

export function FrontpageSection({
  id,
  eyebrow,
  title,
  description,
  children,
  action,
  className,
}: {
  id: string;
  eyebrow?: string;
  title: string;
  description?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={cn('space-y-6', className)}>
      <div className={cn(action && 'flex flex-wrap items-start justify-between gap-3')}>
        <div className="min-w-0 space-y-2">
          {eyebrow ? (
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{eyebrow}</p>
          ) : null}
          <h2 id={id} className="text-balance text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {title}
          </h2>
          {description ? <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}