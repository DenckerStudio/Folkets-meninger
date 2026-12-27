'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type AdminMobileDraftActionsProps = {
  children: ReactNode;
  className?: string;
  /** Ekstra spacer under innhold når handlingsfeltet er sticky på mobil. */
  reserveSpace?: boolean;
};

/**
 * Legger dom-/lagre-handlinger fast over bunnnavigasjonen på mobil (< md).
 * På desktop rendres barna inline som vanlig.
 */
export function AdminMobileDraftActions({
  children,
  className,
  reserveSpace = true,
}: AdminMobileDraftActionsProps) {
  return (
    <>
      <div
        className={cn(
          'md:static md:mt-4 md:border-0 md:bg-transparent md:p-0 md:shadow-none',
          'fixed inset-x-0 z-40 border-t border-border bg-background/95 p-3 shadow-lg backdrop-blur',
          'bottom-[calc(3.5rem+env(safe-area-inset-bottom))] max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))]',
          className,
        )}
        data-testid="admin-mobile-draft-actions"
      >
        <div className="mx-auto w-full max-w-6xl space-y-2">{children}</div>
      </div>
      {reserveSpace ? (
        <div
          className="h-28 md:hidden"
          aria-hidden
          data-testid="admin-mobile-draft-actions-spacer"
        />
      ) : null}
    </>
  );
}