'use client';

import Link from 'next/link';
import { ArrowRight, Shield } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/empty-state';
import { ADMIN_URL } from '@/lib/routes';
import { minSideSectionHref } from '@/lib/min-side/sections';
import { cn } from '@/lib/utils';

type ProfileOverviewProps = {
  showAdminLink?: boolean;
  /** Saker brukeren har markert holdning på (engasjerte). */
  engagedStanceCount?: number;
  loading?: boolean;
};

export function ProfileOverview({
  showAdminLink = false,
  engagedStanceCount = 0,
  loading = false,
}: ProfileOverviewProps) {
  const hasActivity = engagedStanceCount > 0;

  return (
    <div className="space-y-4">
      {loading ? (
        <p className="text-sm text-muted-foreground">Laster…</p>
      ) : hasActivity ? (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground">Min påvirkning</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Du har markert holdning på{' '}
            <span className="font-semibold text-foreground">{engagedStanceCount}</span>{' '}
            {engagedStanceCount === 1 ? 'sak' : 'saker'}. Full oversikt over påvirkning kommer snart
            — her ser du det som allerede er registrert.
          </p>
          <p className="mt-4">
            <Link
              href={minSideSectionHref('mine-holdninger')}
              className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand hover:underline"
            >
              Se mine holdninger
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </p>
        </div>
      ) : (
        <EmptyState
          title="Ingen påvirkning registrert ennå"
          description="Når du markerer holdning på saker eller stemmer i avstemninger, vises det her."
          action={
            <Link
              href={minSideSectionHref('mine-holdninger')}
              className="inline-flex min-h-11 items-center rounded-xl bg-brand px-6 py-3 text-sm font-medium text-brand-foreground hover:bg-brand/90"
            >
              Kom i gang med holdninger
            </Link>
          }
        />
      )}

      {showAdminLink ? (
        <Link
          href={ADMIN_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm font-medium text-foreground transition-colors',
            'hover:border-brand/40 hover:bg-muted/50',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
          )}
        >
          <Shield className="h-4 w-4 text-brand" aria-hidden />
          Åpne admin-hub
        </Link>
      ) : null}
    </div>
  );
}