'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { adminMobileBottomInset } from '@/lib/admin/mobile-chrome';
import { cn } from '@/lib/utils';

type AdminMobileDraftActionsProps = {
  children: ReactNode;
  className?: string;
  /** Reserver plass i dokumentflyt så innhold over kan scroller forbi feltet. */
  reserveSpace?: boolean;
};

/**
 * Faste dom-/lagre-handlinger over bunnnavigasjonen på mobil (< md).
 * På desktop rendres ikke komponenten (bruk inline-handlinger i panel).
 */
export function AdminMobileDraftActions({
  children,
  className,
  reserveSpace = true,
}: AdminMobileDraftActionsProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const [barHeightPx, setBarHeightPx] = useState(0);

  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const measure = () => setBarHeightPx(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [children]);

  return (
    <>
      <div
        ref={barRef}
        style={{ bottom: adminMobileBottomInset() }}
        className={cn(
          'fixed inset-x-0 z-40 border-t border-border bg-background/95 px-2 py-2 shadow-lg backdrop-blur md:hidden',
          className,
        )}
        data-testid="admin-mobile-draft-actions"
      >
        <div className="mx-auto w-full max-w-6xl space-y-1.5">{children}</div>
      </div>
      {reserveSpace && barHeightPx > 0 ? (
        <div
          className="md:hidden"
          style={{ height: barHeightPx }}
          aria-hidden
          data-testid="admin-mobile-draft-actions-spacer"
        />
      ) : null}
    </>
  );
}