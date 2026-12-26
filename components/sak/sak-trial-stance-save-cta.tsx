'use client';

import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { loginPathForSaveTrialStance } from '@/lib/auth/stance-save-login';
import { routes } from '@/lib/routes';
import { touchTargetLinkClass } from '@/lib/touch-target';
import { cn } from '@/lib/utils';

export function SakTrialStanceSaveCta({
  sakId,
  className,
}: {
  sakId: string;
  className?: string;
}) {
  const sakPath = routes.sak(sakId);
  const loginHref = loginPathForSaveTrialStance(sakPath);

  return (
    <div
      data-trial-stance-preview=""
      className={cn(
        'rounded-2xl border border-brand/30 bg-brand/5 p-4 text-center sm:p-5 sm:text-left',
        className,
      )}
    >
      <p className="flex items-center justify-center gap-2 text-sm font-semibold text-brand sm:justify-start">
        <Sparkles className="h-4 w-4 shrink-0" aria-hidden />
        Forhåndsvisning — ikke lagret ennå
      </p>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Valget ditt ligger bare i denne nettleseren og teller ikke i folkets offentlige resultat. Logg inn
        eller registrer deg gratis for å lagre stemmen, få den med i folkets tall, og låse opp egen statistikk,
        hjertesaker og partimatch over tid.
      </p>
      <Link
        href={loginHref}
        data-save-trial-stance-cta=""
        className={cn(
          touchTargetLinkClass,
          'mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-brand-foreground hover:bg-brand/90 sm:w-auto',
        )}
      >
        Lagre stemmen min
      </Link>
    </div>
  );
}