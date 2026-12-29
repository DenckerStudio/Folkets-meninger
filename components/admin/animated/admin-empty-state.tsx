'use client';

import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { AdminStackedEmptyState } from '@/components/admin/animated/stacked-empty-state';
import { cn } from '@/lib/utils';

type AdminEmptyStateProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: LucideIcon;
  className?: string;
  tone?: 'empty' | 'error';
  compact?: boolean;
};

/**
 * Tom tilstand for fm-admin: full variant bruker 21st stacked-empty-state;
 * kompakt variant holder enkel ramme (lister og paneler).
 */
export function AdminEmptyState({
  title,
  description,
  action,
  icon,
  className,
  tone = 'empty',
  compact = false,
}: AdminEmptyStateProps) {
  if (compact) {
    const TitleTag = 'p';
    return (
      <div
        className={cn(
          'rounded-2xl border border-dashed px-4 py-8 text-center',
          tone === 'error'
            ? 'border-destructive/30 bg-destructive/5'
            : 'border-border bg-card',
          className,
        )}
        role={tone === 'error' ? 'alert' : 'status'}
      >
        <TitleTag className="text-base font-semibold text-foreground">{title}</TitleTag>
        {description ? (
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{description}</p>
        ) : null}
        {action ? <div className="mt-4">{action}</div> : null}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'rounded-2xl border border-dashed py-8',
        tone === 'error'
          ? 'border-destructive/30 bg-destructive/5'
          : 'border-border bg-card',
        className,
      )}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <AdminStackedEmptyState
        icon={icon}
        title={title}
        description={description}
        actions={action ?? null}
      />
    </div>
  );
}