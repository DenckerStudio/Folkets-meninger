'use client';

import Link from 'next/link';
import { WebAnimatedGroup } from '@/components/motion/web/web-animated-group';
import type { FrontpageVoteringStripItem } from '@/lib/landing/frontpage-data';
import { FRONTPAGE_SECTION } from '@/lib/landing/frontpage-copy';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { formatNumber } from '@/lib/utils';
import { FrontpageEmptyState, FrontpageSection, frontpageFocusRing } from '@/components/frontpage/frontpage-section';

type FrontpageVoteringStripProps = {
  items: FrontpageVoteringStripItem[];
  loadFailed?: boolean;
};

function VoteringSplitBar({ forCount, motCount }: { forCount: number; motCount: number }) {
  const total = forCount + motCount;
  const forPct = total > 0 ? Math.round((forCount / total) * 100) : 0;
  const motPct = total > 0 ? 100 - forPct : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="bg-brand" style={{ width: `${forPct}%` }} />
        <div className="bg-brand-accent" style={{ width: `${motPct}%` }} />
      </div>
      <p className="text-xs text-muted-foreground">
        For {formatNumber(forCount)} · Mot {formatNumber(motCount)}
      </p>
    </div>
  );
}

function VoteringStripCard({ item }: { item: FrontpageVoteringStripItem }) {
  const outcomeIsPass = item.outcomeLabel === 'Vedtatt';
  return (
    <Link
      href={item.href}
      className={cn(
        frontpageFocusRing,
        'flex min-w-[17rem] shrink-0 snap-start flex-col rounded-2xl border border-border bg-card p-4 transition-colors hover:border-brand/35',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-xs font-semibold',
            outcomeIsPass ? 'bg-brand/10 text-brand' : 'bg-brand-accent/10 text-brand-accent',
          )}
        >
          {item.outcomeLabel}
        </span>
        {item.votedAtLabel ? (
          <span className="text-xs text-muted-foreground">{item.votedAtLabel}</span>
        ) : null}
      </div>
      <h3 className="mt-2 text-sm font-semibold leading-snug text-foreground line-clamp-3">{item.title}</h3>
      <div className="mt-3">
        <VoteringSplitBar forCount={item.antallFor} motCount={item.antallMot} />
      </div>
    </Link>
  );
}

export function FrontpageVoteringStrip({ items, loadFailed }: FrontpageVoteringStripProps) {
  return (
    <FrontpageSection
      id="frontpage-voteringer"
      title={FRONTPAGE_SECTION.voteringStrip}
      description="Nylige voteringer i Stortinget — med utfallsmerke og fordeling."
    >
      {loadFailed ? (
        <FrontpageEmptyState action={{ href: routes.saker, label: 'Se saker' }}>
          Voteringsoversikten er midlertidig utilgjengelig.
        </FrontpageEmptyState>
      ) : items.length ? (
        <div
          className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-2 snap-x snap-mandatory scroll-px-4 sm:mx-0 sm:px-0"
          role="list"
        >
        <WebAnimatedGroup
          as="div"
          asChild="div"
          preset="fade"
          className="flex gap-4"
        >
          {items.map((item) => (
            <div key={item.issueId} className="snap-start" role="listitem">
              <VoteringStripCard item={item} />
            </div>
          ))}
        </WebAnimatedGroup>
        </div>
      ) : (
        <FrontpageEmptyState action={{ href: routes.denneUka, label: 'Se ukeoversikt' }}>
          Ingen nylige voteringer i perioden vi viser her.
        </FrontpageEmptyState>
      )}
    </FrontpageSection>
  );
}