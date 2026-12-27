'use client';

import Link from 'next/link';
import type { AdminSakPollIndexRow } from '@/lib/admin/sak-poll-index';
import { AdminResponsiveDataTable } from '@/components/admin/responsive-data-table';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

const STATUS_CLASS: Record<string, string> = {
  ingen: 'bg-muted text-muted-foreground',
  åpen: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200',
  stengt: 'bg-muted text-foreground',
  utkast: 'bg-amber-100 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100',
  annet: 'bg-muted text-muted-foreground',
};

function statusPill(label: AdminSakPollIndexRow['pollStatusLabel']) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize',
        STATUS_CLASS[label] ?? STATUS_CLASS.annet,
      )}
    >
      {label}
    </span>
  );
}

type AdminSakPollIndexTableProps = {
  rows: AdminSakPollIndexRow[];
};

export function AdminSakPollIndexTable({ rows }: AdminSakPollIndexTableProps) {
  return (
    <AdminResponsiveDataTable
      data-testid="admin-sak-poll-index"
      rows={rows}
      getRowKey={(row) => `${row.issueId}:${row.pollId ?? 'none'}`}
      columns={[
        {
          id: 'issueId',
          header: 'Saks-id',
          mobileLabel: 'Saks-id',
          cell: (row) => (
            <span className="font-mono text-sm tabular-nums">{row.issueId}</span>
          ),
        },
        {
          id: 'title',
          header: 'Tittel',
          mobileLabel: 'Tittel',
          cell: (row) => (
            <span className="line-clamp-3 text-sm">{row.issueTitle ?? row.pollTitle ?? '—'}</span>
          ),
        },
        {
          id: 'pollStatus',
          header: 'Avstemning',
          mobileLabel: 'Avstemning',
          cell: (row) => statusPill(row.pollStatusLabel),
        },
        {
          id: 'action',
          header: 'Handling',
          hideOnMobile: true,
          headerClassName: 'text-right',
          className: 'text-right',
          cell: (row) => (
            <Link
              href={routes.adminSakPoll(row.issueId)}
              className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Administrer
            </Link>
          ),
        },
      ]}
      renderMobileCardFooter={(row) => (
        <Link
          href={routes.adminSakPoll(row.issueId)}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border bg-card px-3 text-sm font-medium text-brand hover:bg-muted/50"
        >
          Administrer
        </Link>
      )}
    />
  );
}