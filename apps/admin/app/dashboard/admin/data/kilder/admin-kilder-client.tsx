'use client';

import { BookOpen } from 'lucide-react';
import { AdminBackLink } from '@/admin-components/admin-app-shell';
import { AdminResponsiveDataTable } from '@/components/admin/responsive-data-table';
import { PageHeader } from '@/components/page-header';
import type { AdminKildeOverview } from '@/lib/admin/kilder/overview';
import {
  adminCaptureSourceTypeLabel,
  adminRagCorpusLabel,
  adminRagDocumentTypeLabel,
} from '@/lib/admin/kilder/source-type-labels';
import { formatMediumDateTime } from '@/lib/format/date';
const NOT_READY_MESSAGE = 'Kildeoversikten er ikke tilgjengelig akkurat nå.';

function formatNbDate(iso: string | null): string {
  if (!iso) return '—';
  const formatted = formatMediumDateTime(iso);
  return formatted || '—';
}

function formatInt(n: number): string {
  return n.toLocaleString('nb-NO');
}

type Props = {
  initialData: AdminKildeOverview;
  embedded?: boolean;
};

export default function AdminKilderClient({ initialData, embedded = false }: Props) {
  return (
    <div className={embedded ? 'space-y-6' : 'space-y-6'}>
      {embedded ? null : <AdminBackLink />}
      {embedded ? null : (
        <div className="flex items-start gap-3">
          <BookOpen className="mt-1 h-6 w-6 shrink-0 text-brand" aria-hidden />
          <PageHeader
            as="h2"
            title="Kilder"
            description="Oversikt over dokumenter, tekstbiter og oppfangede kilder i databasen."
          />
        </div>
      )}

      {!initialData.ready ? (
        <p
          role="status"
          className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-foreground"
        >
          {NOT_READY_MESSAGE}
        </p>
      ) : (
        <>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-card p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Siste tekstbit
              </dt>
              <dd className="mt-1 text-sm text-foreground">{formatNbDate(initialData.lastChunkAt)}</dd>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Siste sak-dokument
              </dt>
              <dd className="mt-1 text-sm text-foreground">
                {formatNbDate(initialData.lastIssueDocumentFetchAt)}
              </dd>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Siste høringsdokument
              </dt>
              <dd className="mt-1 text-sm text-foreground">
                {formatNbDate(initialData.lastHearingDocumentUpdateAt)}
              </dd>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Generert
              </dt>
              <dd className="mt-1 text-sm text-foreground">{formatNbDate(initialData.generatedAt)}</dd>
            </div>
          </dl>

          <section className="space-y-3">
            <h3 className="text-lg font-semibold text-foreground">Tekstgrunnlag (dokumenter og tekstbiter)</h3>
            <p className="text-sm text-muted-foreground">
              Gruppert etter dokumenttype og korpus. Perioder teller nye tekstbiter etter opprettelsestidspunkt.
            </p>
            {initialData.ragBySourceType.length === 0 ? (
              <p className="text-sm text-muted-foreground" role="status">
                Ingen tekstbiter i korpus ennå.
              </p>
            ) : (
              <AdminResponsiveDataTable
                data-testid="admin-kilder-rag-table"
                rows={initialData.ragBySourceType}
                getRowKey={(row) => `${row.corpus}-${row.sourceType}`}
                columns={[
                  {
                    id: 'sourceType',
                    header: 'Dokumenttype',
                    mobileLabel: 'Dokumenttype',
                    cell: (row) => adminRagDocumentTypeLabel(row.sourceType),
                  },
                  {
                    id: 'corpus',
                    header: 'Korpus',
                    mobileLabel: 'Korpus',
                    cell: (row) => adminRagCorpusLabel(row.corpus),
                  },
                  {
                    id: 'documents',
                    header: 'Dokumenter',
                    mobileLabel: 'Dokumenter',
                    headerClassName: 'text-right',
                    className: 'text-right tabular-nums',
                    cell: (row) => formatInt(row.documentCount),
                  },
                  {
                    id: 'chunks',
                    header: 'Tekstbiter',
                    mobileLabel: 'Tekstbiter',
                    headerClassName: 'text-right',
                    className: 'text-right tabular-nums',
                    cell: (row) => formatInt(row.chunkCount),
                  },
                  {
                    id: 'chunks7d',
                    header: '7 d',
                    mobileLabel: '7 d',
                    headerClassName: 'text-right',
                    className: 'text-right tabular-nums',
                    cell: (row) => formatInt(row.chunks7d),
                  },
                  {
                    id: 'chunks30d',
                    header: '30 d',
                    mobileLabel: '30 d',
                    headerClassName: 'text-right',
                    className: 'text-right tabular-nums',
                    cell: (row) => formatInt(row.chunks30d),
                  },
                  {
                    id: 'chunks90d',
                    header: '90 d',
                    mobileLabel: '90 d',
                    headerClassName: 'text-right',
                    className: 'text-right tabular-nums',
                    cell: (row) => formatInt(row.chunks90d),
                  },
                  {
                    id: 'lastChunk',
                    header: 'Siste tekstbit',
                    mobileLabel: 'Siste tekstbit',
                    cell: (row) => formatNbDate(row.lastChunkAt),
                  },
                ]}
              />
            )}
          </section>

          <section className="space-y-3">
            <h3 className="text-lg font-semibold text-foreground">Oppfanget (aksjonskilder)</h3>
            <p className="text-sm text-muted-foreground">
              Antall kilder per type fra oppfangingspipen. Perioder basert på innhentingstidspunkt.
            </p>
            {initialData.captureBySourceType.length === 0 ? (
              <p className="text-sm text-muted-foreground" role="status">
                Ingen oppfangede kilder ennå.
              </p>
            ) : (
              <AdminResponsiveDataTable
                data-testid="admin-kilder-capture-table"
                rows={initialData.captureBySourceType}
                getRowKey={(row) => row.sourceType}
                columns={[
                  {
                    id: 'sourceType',
                    header: 'Kildetype',
                    mobileLabel: 'Kildetype',
                    cell: (row) => adminCaptureSourceTypeLabel(row.sourceType),
                  },
                  {
                    id: 'sourceCount',
                    header: 'Kilder',
                    mobileLabel: 'Kilder',
                    headerClassName: 'text-right',
                    className: 'text-right tabular-nums',
                    cell: (row) => formatInt(row.sourceCount),
                  },
                  {
                    id: 'sources7d',
                    header: '7 d',
                    mobileLabel: '7 d',
                    headerClassName: 'text-right',
                    className: 'text-right tabular-nums',
                    cell: (row) => formatInt(row.sources7d),
                  },
                  {
                    id: 'sources30d',
                    header: '30 d',
                    mobileLabel: '30 d',
                    headerClassName: 'text-right',
                    className: 'text-right tabular-nums',
                    cell: (row) => formatInt(row.sources30d),
                  },
                  {
                    id: 'sources90d',
                    header: '90 d',
                    mobileLabel: '90 d',
                    headerClassName: 'text-right',
                    className: 'text-right tabular-nums',
                    cell: (row) => formatInt(row.sources90d),
                  },
                  {
                    id: 'lastFetched',
                    header: 'Siste innhenting',
                    mobileLabel: 'Siste innhenting',
                    cell: (row) => formatNbDate(row.lastFetchedAt),
                  },
                ]}
              />
            )}
          </section>
        </>
      )}
    </div>
  );
}