'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { EmptyState } from '@/components/dashboard/empty-state';
import { MotionList, MotionListRow } from '@/components/motion/list-row';
import { ProfileCard } from '@/components/profile/profile-card';
import { formatDate } from '@/lib/format/date';
import type { InterestFeedItem, InterestFeedPayload } from '@/lib/profile/interest-feed/types';
import { DEBATE_SUMMARY_SOURCE_LABEL } from '@/lib/research/debate-summaries/constants';
import { cn } from '@/lib/utils';

type ProfileInterestFeedProps = {
  interestCategories: string[];
  interestLabels: string[];
};

function FeedSection({
  title,
  description,
  items,
  emptyText,
  sortLabel,
}: {
  title: string;
  description: string;
  items: InterestFeedItem[];
  emptyText: string;
  sortLabel: (item: InterestFeedItem) => string;
}) {
  return (
    <ProfileCard title={title} description={description}>
      {items.length === 0 ? (
        <p className="text-sm leading-relaxed text-muted-foreground">{emptyText}</p>
      ) : (
        <MotionList className="divide-y divide-border overflow-hidden rounded-xl border border-border">
          {items.map((item) => (
            <MotionListRow id={item.issueId} key={item.issueId}>
              <Link
                href={item.href}
                className="group block px-4 py-4 transition-colors hover:bg-muted/50"
              >
                <p className="truncate text-sm font-medium text-foreground group-hover:text-brand">
                  {item.title}
                </p>
                {item.matchedThemes.length > 0 ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {item.matchedThemes.join(' · ')}
                  </p>
                ) : null}
                {item.debateHeadline ? (
                  <div className="mt-3 rounded-lg border border-border bg-muted/20 px-3 py-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      {DEBATE_SUMMARY_SOURCE_LABEL}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-foreground">
                      {item.debateHeadline}
                    </p>
                  </div>
                ) : null}
                <p className="mt-2 text-xs text-muted-foreground">{sortLabel(item)}</p>
              </Link>
            </MotionListRow>
          ))}
        </MotionList>
      )}
    </ProfileCard>
  );
}

export function ProfileInterestFeed({ interestCategories, interestLabels }: ProfileInterestFeedProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [feed, setFeed] = useState<InterestFeedPayload | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetch('/api/user/interest-feed', { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error('feed');
        return res.json();
      })
      .then((json) => {
        if (cancelled) return;
        if (json && typeof json === 'object') {
          setFeed(json as InterestFeedPayload);
        } else {
          setError(true);
        }
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const hasLocalSelection =
    interestCategories.some((c) => c.trim().length > 0) ||
    interestLabels.some((l) => l.trim().length > 0);

  if (loading) {
    return (
      <ProfileCard title="Tema-feed" description="Saker innen hjertesakene dine.">
        <p className="text-sm text-muted-foreground">Laster feed…</p>
      </ProfileCard>
    );
  }

  if (error) {
    return (
      <ProfileCard title="Tema-feed" description="Saker innen hjertesakene dine.">
        <p className="rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
          Feeden er midlertidig utilgjengelig. Prøv igjen senere.
        </p>
      </ProfileCard>
    );
  }

  if (!hasLocalSelection && !feed?.hasInterests) {
    return (
      <EmptyState
        compact
        title="Velg hjertesaker for å se feed"
        description="Når du har valgt minst ett interesseområde eller emne, viser vi nye saker og det som diskuteres nå."
        action={
          <a
            href="#velg-hjertesaker"
            className={cn(
              'inline-flex min-h-11 items-center rounded-xl bg-brand px-6 py-3 text-sm font-medium text-brand-foreground hover:bg-brand/90',
            )}
          >
            Velg hjertesaker
          </a>
        }
      />
    );
  }

  const newItems = feed?.newItems ?? [];
  const discussedItems = feed?.discussedItems ?? [];

  return (
    <div className="space-y-6">
      <FeedSection
        title="Nye saker"
        description="Nylig opprettet eller oppdatert innen temaene du følger."
        items={newItems}
        emptyText="Ingen nye saker akkurat nå i hjertesakene dine. Sjekk igjen senere."
        sortLabel={(item) => `Oppdatert ${formatDate(item.sortKey)}`}
      />
      <FeedSection
        title="Diskuteres nå"
        description="Saker med mest nylig aktivitet i appen innen temaene dine."
        items={discussedItems}
        emptyText="Ingen saker med nylig aktivitet i hjertesakene dine akkurat nå."
        sortLabel={(item) => `Aktivitet ${formatDate(item.sortKey)}`}
      />
    </div>
  );
}