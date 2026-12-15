import Link from 'next/link';
import type { User } from '@supabase/supabase-js';
import type { MinSideOverviewSnapshot, OverviewStat } from '@/lib/min-side/overview';
import { minSideSectionHref } from '@/lib/min-side/sections';
import { ADMIN_URL, routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { MinSideOverviewIdentity } from '@/components/min-side/min-side-overview-identity';
import { EmptyState } from '@/components/dashboard/empty-state';
import type { EarnedBadge } from '@/lib/knowledge/types';
import type { UserPointsProgress } from '@/lib/user-points-levels';

type MinSideOverviewPanelProps = {
  user: User;
  snapshot: MinSideOverviewSnapshot | null;
  points: number;
  pointsProgress: UserPointsProgress | null;
  badges: EarnedBadge[];
  isStemmePlus: boolean;
  showAdminLink?: boolean;
};

const UNAVAILABLE_LABEL = 'Midlertidig utilgjengelig';

function formatNumber(stat: OverviewStat<number>): { value: string; hint?: string } {
  if (stat.status === 'unavailable') {
    return { value: '–', hint: UNAVAILABLE_LABEL };
  }
  return { value: String(stat.value) };
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-foreground">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function MinSideOverviewPanel({
  user,
  snapshot,
  points,
  pointsProgress,
  badges,
  isStemmePlus,
  showAdminLink = false,
}: MinSideOverviewPanelProps) {
  const engagedCount =
    snapshot?.stanceCount.status === 'ok' ? snapshot.stanceCount.value : null;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-foreground">Min påvirkning</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Et første bilde av det du har bidratt med. Mer detaljert påvirkning kommer i en senere
          oppdatering.
        </p>
      </div>

      <MinSideOverviewIdentity
        user={user}
        points={points}
        pointsProgress={pointsProgress}
        badges={badges}
        isStemmePlus={isStemmePlus}
      />

      {snapshot === null ? (
        <p className="rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
          Nøkkeltall er midlertidig utilgjengelig.
        </p>
      ) : engagedCount === 0 &&
        snapshot.pollVoteCount.status === 'ok' &&
        snapshot.pollVoteCount.value === 0 ? (
        <EmptyState
          title="Ingen påvirkning registrert ennå"
          description="Når du markerer holdning på saker eller stemmer i avstemninger, vises tallene dine her."
          action={
            <Link
              href={minSideSectionHref('mine-holdninger')}
              className="inline-flex min-h-11 items-center rounded-xl bg-brand px-6 py-3 text-sm font-medium text-brand-foreground hover:bg-brand/90"
            >
              Utforsk saker
            </Link>
          }
        />
      ) : (
        <ImpactStatGrid snapshot={snapshot} />
      )}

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

function ImpactStatGrid({ snapshot }: { snapshot: MinSideOverviewSnapshot }) {
  const stance = formatNumber(snapshot.stanceCount);
  const polls = formatNumber(snapshot.pollVoteCount);
  const opinions = formatNumber(snapshot.opinionCount);

  const stemmerSum =
    stance.value !== '–' && polls.value !== '–'
      ? String(Number(stance.value) + Number(polls.value))
      : stance.value !== '–'
        ? stance.value
        : polls.value !== '–'
          ? polls.value
          : '–';

  const stemmerHint =
    stance.hint || polls.hint ? UNAVAILABLE_LABEL : 'Saker og avstemninger';

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <StatCard label="Stemmer og holdninger" value={stemmerSum} hint={stemmerHint} />
      <StatCard label="Meninger" value={opinions.value} hint={opinions.hint ?? 'Publiserte innlegg'} />
      <StatCard
        label="Holdninger på saker"
        value={stance.value}
        hint={stance.hint ?? 'Unike saker du har tatt stilling til'}
      />
    </div>
  );
}