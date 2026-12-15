'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/empty-state';
import { MotionList, MotionListRow } from '@/components/motion/list-row';
import { ProfileCard } from '@/components/profile/profile-card';
import { formatDate } from '@/lib/format/date';
import { routes } from '@/lib/routes';
import type { StanceIssueUpdateEvent, StanceIssueUpdatesByIssueId } from '@/lib/stances/issue-updates';
import { ISSUE_STANCE_LABELS, type StanceHistoryItem } from '@/lib/stances/types';
import { cn } from '@/lib/utils';

type ProfileStanceHistoryProps = {
  items: StanceHistoryItem[];
  loading: boolean;
};

function kindLabel(kind: StanceIssueUpdateEvent['kind']): string {
  switch (kind) {
    case 'horing':
      return 'Høring';
    case 'innstilling':
      return 'Innstilling / vedtak';
    case 'votering':
      return 'Votering';
    default: {
      const _exhaustive: never = kind;
      return _exhaustive;
    }
  }
}

function StanceIssueTimeline({
  events,
  updatesLoading,
}: {
  events: StanceIssueUpdateEvent[] | undefined;
  updatesLoading: boolean;
}) {
  if (updatesLoading) {
    return (
      <p className="mt-3 text-sm text-muted-foreground">Laster saksutvikling…</p>
    );
  }

  if (!events || events.length === 0) {
    return (
      <p className="mt-3 text-sm text-muted-foreground">
        Ingen nye hendelser siden du sa din mening.
      </p>
    );
  }

  return (
    <ol className="mt-4 space-y-3 border-l border-border pl-4" aria-label="Saksutvikling">
      {events.map((event) => (
        <li key={`${event.kind}-${event.occurredAt}-${event.title}`} className="relative">
          <span
            className="absolute -left-[1.3rem] top-1.5 h-2.5 w-2.5 rounded-full bg-brand"
            aria-hidden
          />
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {kindLabel(event.kind)} · {formatDate(event.occurredAt)}
          </p>
          <p className="mt-0.5 text-sm text-foreground">{event.title}</p>
          {event.detail ? (
            <p className="mt-1 text-sm text-muted-foreground line-clamp-3">{event.detail}</p>
          ) : null}
          <Link
            href={event.link.href}
            target={event.link.external ? '_blank' : undefined}
            rel={event.link.external ? 'noopener noreferrer' : undefined}
            className={cn(
              'mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand hover:underline',
            )}
          >
            {event.link.label}
            {event.link.external ? <ExternalLink className="h-4 w-4" aria-hidden /> : null}
          </Link>
        </li>
      ))}
    </ol>
  );
}

function stanceItemsSignature(items: StanceHistoryItem[]): string {
  return items.map((item) => `${item.stortinget_issue_id}:${item.updated_at}:${item.stance}`).join('|');
}

export function ProfileStanceHistory({ items, loading }: ProfileStanceHistoryProps) {
  const [updatesByIssue, setUpdatesByIssue] = useState<StanceIssueUpdatesByIssueId>({});
  const [loadedSignature, setLoadedSignature] = useState('');
  const shouldFetchUpdates = !loading && items.length > 0;
  const itemsSignature = shouldFetchUpdates ? stanceItemsSignature(items) : '';
  const updatesLoading = shouldFetchUpdates && loadedSignature !== itemsSignature;

  useEffect(() => {
    if (!shouldFetchUpdates) return;
    if (loadedSignature === itemsSignature) return;

    let cancelled = false;
    fetch('/api/user/stance-issue-updates', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : {}))
      .then((json) => {
        if (cancelled) return;
        if (json && typeof json === 'object' && !Array.isArray(json)) {
          setUpdatesByIssue(json as StanceIssueUpdatesByIssueId);
        } else {
          setUpdatesByIssue({});
        }
      })
      .catch(() => {
        if (!cancelled) setUpdatesByIssue({});
      })
      .finally(() => {
        if (!cancelled) setLoadedSignature(itemsSignature);
      });

    return () => {
      cancelled = true;
    };
  }, [shouldFetchUpdates, itemsSignature, loadedSignature]);

  return (
    <ProfileCard
      title="Mine holdninger"
      description="Enig, uenig eller ikke interessert — og hva som har skjedd i saken etterpå."
    >
      {loading ? (
        <p className="text-center py-8 text-muted-foreground text-sm">Laster holdningshistorikk…</p>
      ) : items.length === 0 ? (
        <EmptyState
          compact
          title="Ingen holdninger ennå"
          description="Se saker og marker holdning for å se historikken din her."
          action={
            <Link href={routes.saker} className="text-sm font-medium text-brand hover:underline">
              Saker
            </Link>
          }
        />
      ) : (
        <MotionList className="divide-y divide-border rounded-xl border border-border overflow-hidden">
          {items.map((item) => (
            <MotionListRow id={item.stortinget_issue_id} key={item.stortinget_issue_id}>
              <div className="px-4 py-4">
                <Link
                  href={routes.sak(item.stortinget_issue_id)}
                  className="group block hover:bg-muted/50 -mx-4 px-4 py-2 rounded-lg transition-colors"
                >
                  <p className="text-sm font-medium text-foreground truncate group-hover:text-brand">
                    {item.title || `Sak ${item.stortinget_issue_id}`}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {ISSUE_STANCE_LABELS[item.stance]} · {formatDate(item.updated_at)}
                  </p>
                </Link>
                <StanceIssueTimeline
                  events={
                    shouldFetchUpdates ? updatesByIssue[item.stortinget_issue_id] : undefined
                  }
                  updatesLoading={updatesLoading}
                />
              </div>
            </MotionListRow>
          ))}
        </MotionList>
      )}
    </ProfileCard>
  );
}