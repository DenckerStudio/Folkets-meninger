'use client';

import { useFormbricksConsent } from '@/hooks/use-formbricks-consent';
import { isFormbricksConsentAndPhase1UiEnabled } from '@/lib/formbricks/flags';
import { cn } from '@/lib/utils';

/** Delte På/Av-knapper for Formbricks-samtykke (banner, personvern, Min side). */
export function FormbricksConsentControls({ className }: { className?: string }) {
  const { consent, applyConsent } = useFormbricksConsent();
  if (!isFormbricksConsentAndPhase1UiEnabled()) return null;

  return (
    <div
      className={cn('flex flex-col gap-2 sm:flex-row', className)}
      data-testid="formbricks-consent-controls"
    >
      <ConsentToggle active={consent === 'granted'} label="På" onClick={() => applyConsent('granted')} />
      <ConsentToggle active={consent === 'denied'} label="Av" onClick={() => applyConsent('denied')} />
    </div>
  );
}

function ConsentToggle({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        'inline-flex min-h-11 flex-1 items-center justify-center rounded-full border px-4 text-sm font-medium transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
        active ? 'border-brand bg-brand/10 text-brand' : 'border-border bg-card text-foreground hover:bg-muted',
      )}
      onClick={onClick}
    >
      {label}
    </button>
  );
}