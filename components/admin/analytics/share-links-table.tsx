'use client';

import type { AdminAnalyticsOverview } from '@/lib/admin/analytics/overview';
import type { AdminStatsPeriodDays } from '@/lib/admin/analytics/period-trend';
import { shareTargetKindLabel } from '@/lib/admin/analytics/share-target-labels';
import { AdminResponsiveDataTable } from '@/components/admin/responsive-data-table';

type ShareLinksTableProps = {
  links: AdminAnalyticsOverview['links'];
  periodDays?: AdminStatsPeriodDays;
};

function formatTarget(link: AdminAnalyticsOverview['links'][number]): string {
  const kind = shareTargetKindLabel(link.targetKind);
  return `${kind} · ${link.targetId}`;
}

function formatClicks(clicks: number): string {
  return clicks.toLocaleString('nb-NO');
}

export function ShareLinksTable({ links, periodDays }: ShareLinksTableProps) {
  if (links.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Ingen delingslenker ennå.
      </p>
    );
  }

  const periodCaption =
    periodDays !== undefined
      ? `Klikk telles i valgt periode (${periodDays} dager).`
      : undefined;

  return (
    <div className="min-w-0">
      {periodCaption ? (
        <p className="mb-2 text-xs text-muted-foreground">{periodCaption}</p>
      ) : null}
      <AdminResponsiveDataTable
        data-testid="admin-share-links"
        rows={links}
        getRowKey={(link) => link.id}
        columns={[
          {
            id: 'code',
            header: 'Kode',
            mobileLabel: 'Kode',
            cell: (link) => (
              <span className="font-mono text-xs" title={link.code}>
                {link.code}
              </span>
            ),
          },
          {
            id: 'target',
            header: 'Mål',
            mobileLabel: 'Mål',
            cell: (link) => {
              const target = formatTarget(link);
              return (
                <span className="truncate text-xs text-muted-foreground" title={target}>
                  {target}
                </span>
              );
            },
          },
          {
            id: 'creator',
            header: 'Opprettet av',
            mobileLabel: 'Opprettet av',
            cell: (link) => (
              <span className="truncate text-xs text-muted-foreground" title={link.creatorEmail}>
                {link.creatorEmail}
              </span>
            ),
          },
          {
            id: 'clicks',
            header: 'Klikk',
            mobileLabel: 'Klikk',
            headerClassName: 'text-right',
            className: 'text-right font-semibold tabular-nums',
            cell: (link) => formatClicks(link.clicks),
          },
        ]}
      />
    </div>
  );
}