'use client';

import Link from 'next/link';
import { WebAnimatedGroup } from '@/components/motion/web/web-animated-group';
import { WebNumberTicker } from '@/components/motion/web/web-number-ticker';
import { ArrowRight, MessageSquare } from 'lucide-react';
import { HeroOpenPollCard } from '@/components/hero-open-poll-card';
import type { FrontpageOpinionCard, FrontpagePollCard } from '@/lib/landing/frontpage-data';
import type { LandingHeroOpenPoll, LandingOpenPollsSnapshot } from '@/lib/landing/home-data';
import { FRONTPAGE_SECTION } from '@/lib/landing/frontpage-copy';
import { routes } from '@/lib/routes';
import { cn, formatNumber } from '@/lib/utils';
import { FrontpageEmptyState, frontpageFocusRing } from '@/components/frontpage/frontpage-section';
import { GlossaryRichText } from '@/components/glossary/glossary-rich-text';

type FrontpageCommunitySectionProps = {
  opinions: FrontpageOpinionCard[];
  polls: FrontpagePollCard[];
  pollsSnapshot: LandingOpenPollsSnapshot | null;
  heroPoll: LandingHeroOpenPoll | null;
  opinionsFailed?: boolean;
  pollsFailed?: boolean;
};

function OpinionCard({ opinion }: { opinion: FrontpageOpinionCard }) {
  return (
    <Link
      href={opinion.href}
      className={cn(
        frontpageFocusRing,
        'group flex flex-col rounded-2xl border border-border bg-card p-5 transition-colors hover:border-brand/30',
      )}
    >
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <MessageSquare className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden />
        <span className="font-medium text-foreground">{opinion.stanceLabel}</span>
        {opinion.issueTitle ? <span className="truncate">· {opinion.issueTitle}</span> : null}
      </div>
      <h3 className="mt-2 text-lg font-semibold leading-snug text-foreground line-clamp-2 group-hover:text-brand">
        {opinion.title}
      </h3>
      <p className="mt-2 flex-1 text-sm text-muted-foreground line-clamp-3">
        <GlossaryRichText text={opinion.excerpt} isolateInteraction />
      </p>
      <p className="mt-3 text-xs text-muted-foreground">
        {formatNumber(opinion.engagementTotal)} reaksjoner
      </p>
    </Link>
  );
}

function PollListCard({ poll }: { poll: FrontpagePollCard }) {
  return (
    <Link
      href={poll.href}
      className={cn(
        frontpageFocusRing,
        'rr-mask flex min-h-11 flex-col rounded-xl border border-border bg-card px-4 py-3 transition-colors hover:bg-muted/40',
      )}
    >
      <span className="font-medium text-foreground line-clamp-2">{poll.title}</span>
      <span className="mt-1 text-xs text-muted-foreground">
        {poll.deadlineLabel ? `Frist ${poll.deadlineLabel}` : 'Åpen avstemning'}
        {poll.totalVotes != null ? (
          <>
            {' · '}
            <WebNumberTicker value={poll.totalVotes} className="text-xs" /> stemmer
          </>
        ) : (
          ''
        )}
      </span>
    </Link>
  );
}

export function FrontpageCommunitySection({
  opinions,
  polls,
  pollsSnapshot,
  heroPoll,
  opinionsFailed,
  pollsFailed,
}: FrontpageCommunitySectionProps) {
  const listPolls = heroPoll ? polls.filter((poll) => poll.id !== heroPoll.pollId) : polls;

  return (
    <div className="grid gap-12 lg:grid-cols-2 lg:gap-10">
      <section aria-labelledby="frontpage-opinions" className="space-y-5">
        <div className="space-y-1">
          <h2 id="frontpage-opinions" className="text-2xl font-bold tracking-tight text-foreground">
            {FRONTPAGE_SECTION.communityTitle}
          </h2>
          <p className="text-sm text-muted-foreground">Les hva folk debatterer — og del din egen mening.</p>
        </div>
        {opinionsFailed ? (
          <FrontpageEmptyState
            title="Kunne ikke laste"
            action={{ href: routes.folketsMeninger, label: 'Gå til debatten' }}
          >
            Kunne ikke laste meninger akkurat nå.
          </FrontpageEmptyState>
        ) : opinions.length ? (
          <WebAnimatedGroup as="div" asChild="div" preset="slide" className="grid gap-4 sm:grid-cols-2">
            {opinions.map((opinion) => (
              <OpinionCard key={opinion.id} opinion={opinion} />
            ))}
          </WebAnimatedGroup>
        ) : (
          <FrontpageEmptyState action={{ href: routes.folketsMeninger, label: 'Skriv en mening' }}>
            Ingen meninger å vise ennå. Bli den første til å ta ordet.
          </FrontpageEmptyState>
        )}
        <Link
          href={routes.folketsMeninger}
          className={cn(
            frontpageFocusRing,
            'inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline',
          )}
        >
          Se alle meninger <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
        </Link>
      </section>

      <section aria-labelledby="frontpage-polls" className="space-y-5">
        <div className="space-y-1">
          <h2 id="frontpage-polls" className="text-2xl font-bold tracking-tight text-foreground">
            {FRONTPAGE_SECTION.pollsTitle}
          </h2>
          <p className="text-sm text-muted-foreground">Stem med Nei, Blank eller Ja — uten at navnet vises.</p>
        </div>
        {pollsFailed ? (
          <FrontpageEmptyState
            title="Kunne ikke laste"
            action={{ href: routes.avstemninger, label: 'Gå til avstemninger' }}
          >
            Avstemninger er midlertidig utilgjengelige.
          </FrontpageEmptyState>
        ) : (
          <div className="space-y-4">
            {heroPoll && pollsSnapshot ? (
              <div className="rr-block rounded-2xl border border-border bg-card p-1">
                <HeroOpenPollCard snapshot={pollsSnapshot} heroPoll={heroPoll} />
              </div>
            ) : null}
            {listPolls.length ? (
              <div className="space-y-2">
                {listPolls.map((poll) => (
                  <PollListCard key={poll.id} poll={poll} />
                ))}
              </div>
            ) : !heroPoll ? (
              <FrontpageEmptyState action={{ href: routes.avstemninger, label: 'Se avstemninger' }}>
                Ingen åpne avstemninger akkurat nå.
              </FrontpageEmptyState>
            ) : null}
          </div>
        )}
        <Link
          href={routes.avstemninger}
          className={cn(
            frontpageFocusRing,
            'inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline',
          )}
        >
          Alle avstemninger <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
        </Link>
      </section>
    </div>
  );
}