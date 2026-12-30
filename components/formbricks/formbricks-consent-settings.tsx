'use client';

import Link from 'next/link';
import { ProfileCard } from '@/components/profile/profile-card';
import { useFormbricksConsent } from '@/hooks/use-formbricks-consent';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

export function FormbricksConsentSettings() {
  const { consent, applyConsent, enabled } = useFormbricksConsent();

  if (!enabled) return null;

  return (
    <ProfileCard
      title="Tilbakemeldingsundersøkelser"
      description="Anonyme spørreundersøkelser på nettstedet, uten kobling til e-post eller konto."
    >
      <p className="text-sm text-muted-foreground">
        Når dette er på, kan vi vise korte undersøkelser og inline tilbakemelding etter lesing eller søk.
        Du kan når som helst slå det av. Se også{' '}
        <Link href={routes.personvern} className="font-medium text-brand hover:underline">
          personvernerklæringen
        </Link>
        .
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <ConsentToggle
          active={consent === 'granted'}
          label="På"
          onClick={() => applyConsent('granted')}
        />
        <ConsentToggle
          active={consent === 'denied'}
          label="Av"
          onClick={() => applyConsent('denied')}
        />
      </div>
    </ProfileCard>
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
