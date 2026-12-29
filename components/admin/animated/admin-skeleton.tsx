'use client';

/**
 * Innlasting for fm-admin (tilpasset shadcn Skeleton — uten HextaUI/@base-ui).
 * HextaUI-skeleton i 21st-arkivet krever @base-ui/react og er ikke tatt med.
 * https://21st.dev/@preetsuthar17/components/skeleton
 */
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export function AdminSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn('bg-muted', className)} />;
}

export function AdminOversiktLoadingSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Laster dagens gjøremål">
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <AdminSkeleton key={key} className="h-28 rounded-xl" />
          ))}
        </div>
        <AdminSkeleton className="h-24 rounded-xl" />
        <AdminSkeleton className="h-32 rounded-xl" />
      </div>
      <p className="sr-only">Laster dagens gjøremål …</p>
    </div>
  );
}