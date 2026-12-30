'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useFormbricksConsent } from '@/hooks/use-formbricks-consent';
import { pathnameBlocksFormbricksEntirely } from '@/lib/formbricks/suppression';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

export function FormbricksConsentBanner() {
  const pathname = usePathname();
  const { consent, applyConsent, enabled } = useFormbricksConsent();

  if (
    !enabled ||
    consent !== null ||
    pathnameBlocksFormbricksEntirely(pathname) ||
    pathname.startsWith('/auth')
  ) {
    return null;
  }

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))] motion-reduce:transition-none"
      role="region"
      aria-label="Valg for tilbakemeldingsundersøkelser"
      data-testid="formbricks-consent-banner"
    >
      <MotionSafePanel className="pointer-events-auto w-full max-w-lg rounded-2xl border border-border bg-card p-4 shadow-lg">
        <p className="text-sm font-medium text-foreground">Tilbakemeldingsundersøkelser</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Av og til viser vi korte, anonyme undersøkelser for å forbedre nettstedet. Vi kobler ikke svarene
          til kontoen din. Les mer i{' '}
          <Link href={routes.personvern} className="font-medium text-brand underline-offset-2 hover:underline">
            personvernerklæringen
          </Link>
          .
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            className={cn(
              'inline-flex min-h-11 items-center justify-center rounded-full border border-border px-4 text-sm font-medium',
              'text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
            )}
            onClick={() => applyConsent('denied')}
          >
            Nei takk
          </button>
          <button
            type="button"
            className={cn(
              'inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-4 text-sm font-semibold text-brand-foreground',
              'hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
            )}
            onClick={() => applyConsent('granted')}
          >
            Ja, det går fint
          </button>
        </div>
      </MotionSafePanel>
    </div>
  );
}

function MotionSafePanel({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        className,
        'motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-300',
      )}
    >
      {children}
    </div>
  );
}