import React from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Heart, ShieldCheck } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { minSideSectionHref } from '@/lib/min-side/sections';
import { ADMIN_URL, routes } from '@/lib/routes';
import { MinSideOverviewIdentity } from '@/components/min-side/min-side-overview-identity';
import { ProfileImpactPanel } from '@/components/profile/profile-impact-panel';
import { ProfileCard } from '@/components/profile/profile-card';
import { PointsProgress } from '@/components/profile/points-progress';
import { KnowledgeBadges } from '@/components/profile/knowledge-badges';
import { QuietDisclosure } from '@/components/ui/quiet-disclosure';
import { buttonVariants } from '@/components/ui/button';
import type { EarnedBadge } from '@/lib/knowledge/types';
import type { UserPointsProgress } from '@/lib/user-points-levels';
import type { UserProfileImpact } from '@/lib/profile/user-impact-model';

type MinSideOverviewPanelProps = {
  user: User;
  impact: UserProfileImpact | null;
  impactError?: boolean;
  points: number | null;
  pointsProgress: UserPointsProgress | null;
  badges: EarnedBadge[] | null;
  isStemmePlus: boolean;
  showAdminLink?: boolean;
};

export function MinSideOverviewPanel({
  user,
  impact,
  impactError = false,
  points,
  pointsProgress,
  badges,
  isStemmePlus,
  showAdminLink = false,
}: MinSideOverviewPanelProps) {
  return (
    <div className="min-w-0 space-y-6 sm:space-y-8">
      <MinSideOverviewIdentity user={user} isStemmePlus={isStemmePlus} />

      <section className="min-w-0 space-y-4" aria-labelledby="min-side-activity-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="min-side-activity-heading" className="text-xl font-semibold tracking-tight text-foreground">Min påvirkning</h2>
            <p className="mt-1 text-sm text-muted-foreground">Din aktivitet i saker og avstemninger.</p>
          </div>
          <Link
            href={minSideSectionHref('mine-holdninger')}
            className={buttonVariants({ variant: 'outline', className: 'min-h-11 px-3' })}
          >
            Mine holdninger
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <ProfileImpactPanel impact={impact} error={impactError} showHistoryLink={false} />
      </section>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <ProfileCard title="Din kunnskapsreise" description="Følg egne fremskritt når du setter deg inn i politiske saker.">
          {points === null ? (
            <p className="text-sm text-muted-foreground" role="status">Kunnskapsnivået kunne ikke lastes akkurat nå.</p>
          ) : (
            <PointsProgress points={points} progress={pointsProgress} compact />
          )}
          {badges === null ? (
            <p className="text-sm text-muted-foreground" role="status">Kunnskapsmerker kunne ikke lastes akkurat nå.</p>
          ) : (
            <QuietDisclosure title="Se kunnskapsmerker">
              <KnowledgeBadges earned={badges} compact />
            </QuietDisclosure>
          )}
        </ProfileCard>

        <ProfileCard title="Neste steg" description="Velg hva du vil utforske videre.">
          <ul className="divide-y divide-border">
            {[
              { href: routes.saker, label: 'Utforsk saker', icon: BookOpen },
              { href: minSideSectionHref('hjertesaker'), label: 'Følg hjertesakene dine', icon: Heart },
              { href: minSideSectionHref('personvern'), label: 'Administrer konto og samtykker', icon: ShieldCheck },
            ].map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="flex min-h-12 min-w-0 items-center gap-3 rounded-lg py-2 text-sm font-medium text-foreground hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Icon className="size-4 shrink-0 text-brand" aria-hidden />
                  <span className="min-w-0 flex-1 break-words">{label}</span>
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          {showAdminLink ? (
            <Link
              href={ADMIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: 'outline', className: 'min-h-11 px-3' })}
            >
              Admin-hub
            </Link>
          ) : null}
        </ProfileCard>
      </div>
    </div>
  );
}
