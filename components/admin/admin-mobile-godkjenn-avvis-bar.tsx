'use client';

import type { ReactNode } from 'react';
import { AdminMobileDraftActions } from '@/components/admin/admin-mobile-draft-actions';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type AdminMobileGodkjennAvvisBarProps = {
  onGodkjenn: () => void;
  onAvvis: () => void;
  godkjennLabel?: string;
  avvisLabel?: string;
  disabled?: boolean;
  /** Kun Godkjenn-knappen; Avvis kan fortsatt være aktiv. */
  godkjennDisabled?: boolean;
  /** Ekstra handlinger over Godkjenn/Avvis (f.eks. Lagre). */
  extraActions?: ReactNode;
  className?: string;
};

/**
 * Fast Godkjenn/Avvis-rad over bunnnavigasjonen på mobil (< md).
 */
export function AdminMobileGodkjennAvvisBar({
  onGodkjenn,
  onAvvis,
  godkjennLabel = 'Godkjenn',
  avvisLabel = 'Avvis',
  disabled = false,
  godkjennDisabled = false,
  extraActions,
  className,
}: AdminMobileGodkjennAvvisBarProps) {
  return (
    <AdminMobileDraftActions className={className}>
      {extraActions ? <div className="flex flex-col-reverse gap-2">{extraActions}</div> : null}
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Godkjenn eller avvis">
        <button
          type="button"
          disabled={disabled || godkjennDisabled}
          onClick={onGodkjenn}
          className={cn(
            'inline-flex min-h-11 items-center justify-center rounded-lg border border-brand bg-brand/15 px-3 py-2.5 text-sm font-medium text-brand disabled:opacity-50',
            VURDER_FOCUS_RING,
          )}
        >
          {godkjennLabel}
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onAvvis}
          className={cn(
            'inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-card px-3 py-2.5 text-sm font-medium text-foreground disabled:opacity-50',
            VURDER_FOCUS_RING,
          )}
        >
          {avvisLabel}
        </button>
      </div>
    </AdminMobileDraftActions>
  );
}