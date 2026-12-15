import Link from 'next/link';
import type { User } from '@supabase/supabase-js';
import { minSideSectionHref } from '@/lib/min-side/sections';
import { ADMIN_URL, routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { MinSideOverviewIdentity } from '@/components/min-side/min-side-overview-identity';
import { ProfileImpactPanel } from '@/components/profile/profile-impact-panel';
import type { EarnedBadge } from '@/lib/knowledge/types';
import type { UserPointsProgress } from '@/lib/user-points-levels';
import type { UserProfileImpact } from '@/lib/profile/user-impact-model';

type MinSideOverviewPanelProps = {
  user: User;
  impact: UserProfileImpact | null;
  impactError?: boolean;
  points: number;
  pointsProgress: UserPointsProgress | null;
  badges: EarnedBadge[];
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
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-foreground">Min påvirkning</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Oversikt over saker du har tatt stilling til, hvordan du ligger an mot andre, og hvor det
          finnes avstemning.
        </p>
      </div>

      <MinSideOverviewIdentity
        user={user}
        points={points}
        pointsProgress={pointsProgress}
        badges={badges}
        isStemmePlus={isStemmePlus}
      />

      <ProfileImpactPanel impact={impact} error={impactError} />

      <section className="flex flex-wrap gap-3">
        <Link
          href={minSideSectionHref('mine-holdninger')}
          className="inline-flex min-h-11 items-center rounded-xl bg-brand px-4 text-sm font-semibold text-brand-foreground hover:bg-brand/90"
        >
          Mine holdninger
        </Link>
        <Link
          href={routes.saker}
          className={cn(
            'inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted',
          )}
        >
          Saker
        </Link>
        {showAdminLink ? (
          <Link
            href={ADMIN_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
          >
            Admin-hub
          </Link>
        ) : null}
      </section>
    </div>
  );
}