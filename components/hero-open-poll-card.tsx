import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { LandingHeroOpenPoll, LandingOpenPollsSnapshot } from '@/lib/landing/home-data';
import { formatPollDisplayTitle } from '@/lib/polls/display-title';
import { routes } from '@/lib/routes';
import { formatNumber } from '@/lib/utils';
import { LandingAggregateNotice } from '@/components/trust/landing-aggregate-notice';

const HeroOpenPollBallot = dynamic(
  () => import('@/components/hero-open-poll-ballot').then((mod) => mod.HeroOpenPollBallot),
  {
    loading: () => (
      <div
        className="mt-4 flex min-h-11 w-full motion-safe:animate-pulse rounded-xl border border-border bg-muted/60"
        aria-hidden
      />
    ),
  },
);

const landingLinkFocusClass =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

type HeroOpenPollCardProps = {
  snapshot: LandingOpenPollsSnapshot;
  heroPoll: LandingHeroOpenPoll;
};

function formatHeroPollMeta(snapshot: LandingOpenPollsSnapshot, deadlineLabel: string | null): string {
  const countPart = `${formatNumber(snapshot.openCount)} åpen avstemning${snapshot.openCount === 1 ? '' : 'er'}`;
  if (!deadlineLabel) return countPart;
  return `${countPart} · frist ${deadlineLabel}`;
}

export function HeroOpenPollCard({ snapshot, heroPoll }: HeroOpenPollCardProps) {
  const title = formatPollDisplayTitle(heroPoll.title.trim() || 'Avstemning');
  const metaDeadline = heroPoll.deadlineLabel ?? snapshot.nearestDeadlineLabel;
  const meta = formatHeroPollMeta(snapshot, metaDeadline);

  const titleId = `hero-open-poll-${heroPoll.pollId}-title`;

  return (
    <div
      className="mx-auto mt-8 w-full max-w-xl rounded-2xl border border-border bg-card px-4 py-5 text-left text-sm text-card-foreground shadow-sm backdrop-blur-md sm:px-5"
      role="region"
      aria-labelledby={titleId}
    >
      <p className="text-center text-xs font-medium text-muted-foreground sm:text-sm">{meta}</p>
      <h2
        id={titleId}
        className="mt-3 text-balance text-center text-lg font-semibold leading-snug text-brand sm:text-xl"
      >
        {title}
      </h2>
      <div className="mt-4">
        <LandingAggregateNotice
          count={snapshot.publicVoteCount ?? undefined}
          countLabel="stemmer"
          countLabelSingular="stemme"
          className="mb-2 text-center"
        />
        {heroPoll.totalsLoadError ? (
          <p className="mb-2 text-center text-xs text-muted-foreground" role="status">
            Stemmetall er ikke tilgjengelig akkurat nå. Du kan fortsatt avgi stemme.
          </p>
        ) : null}
        <HeroOpenPollBallot poll={heroPoll} />
      </div>
      {snapshot.publicVoteCount != null ? (
        <p className="mt-3 text-center text-xs text-muted-foreground">
          {formatNumber(snapshot.publicVoteCount)} stemmer registrert (samlet, uten navn)
        </p>
      ) : null}
      <div className="mt-4 flex justify-center">
        <Link
          href={routes.avstemninger}
          className={`inline-flex min-h-11 items-center gap-1 rounded-full px-3 py-2 text-sm font-semibold text-brand underline-offset-2 hover:underline ${landingLinkFocusClass}`}
        >
          Se alle avstemninger
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
        </Link>
      </div>
    </div>
  );
}