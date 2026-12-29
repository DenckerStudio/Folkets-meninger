'use client';

import type { ReactNode } from 'react';
import { Layers } from 'lucide-react';
import { AdminBackLink } from '@/admin-components/admin-app-shell';
import { AdminResponsiveDataTable } from '@/components/admin/responsive-data-table';
import { PageHeader } from '@/components/page-header';
import type { AdminEmbeddingCoverage } from '@/lib/admin/embeddings/coverage';
import { formatMediumDateTime } from '@/lib/format/date';
const NOT_READY_MESSAGE = 'Embedding-dekning er ikke tilgjengelig akkurat nå.';

function formatNbDate(iso: string | null): string {
  if (!iso) return '—';
  const formatted = formatMediumDateTime(iso);
  return formatted || '—';
}

function formatInt(n: number): string {
  return n.toLocaleString('nb-NO');
}

function formatPercentShare(share: number): string {
  if (!Number.isFinite(share)) return '—';
  return `${(share * 100).toLocaleString('nb-NO', { maximumFractionDigits: 1 })} %`;
}

function StatusGrid({
  title,
  dimension,
  modelTag,
  ready,
  pending,
  failed,
  extra,
}: {
  title: string;
  dimension: number;
  modelTag?: string;
  ready: number;
  pending: number;
  failed: number;
  extra?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
      <h4 className="font-semibold text-foreground">{title}</h4>
      <p className="text-sm text-muted-foreground">
        Dimensjon {formatInt(dimension)}
        {modelTag ? ` · modelltag ${modelTag}` : null}
      </p>
      <dl className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-muted/40 p-3">
          <dt className="text-xs text-muted-foreground">Klar</dt>
          <dd className="text-lg font-semibold tabular-nums text-foreground">{formatInt(ready)}</dd>
        </div>
        <div className="rounded-lg bg-muted/40 p-3">
          <dt className="text-xs text-muted-foreground">Venter</dt>
          <dd className="text-lg font-semibold tabular-nums text-foreground">{formatInt(pending)}</dd>
        </div>
        <div className="rounded-lg bg-muted/40 p-3">
          <dt className="text-xs text-muted-foreground">Feilet</dt>
          <dd className="text-lg font-semibold tabular-nums text-foreground">{formatInt(failed)}</dd>
        </div>
      </dl>
      {extra}
    </div>
  );
}

type Props = {
  initialData: AdminEmbeddingCoverage;
  embedded?: boolean;
  embedQueuePending?: number | null;
  embedQueuePipelineMessage?: string | null;
};

export default function AdminEmbeddingsClient({
  initialData,
  embedded = false,
  embedQueuePending = null,
  embedQueuePipelineMessage = null,
}: Props) {
  const backlog = initialData.backlogHealth;
  const pendingV2Total =
    backlog && typeof backlog.pending_v2_total === 'number' ? backlog.pending_v2_total : null;

  const pipelinePendingFromCoverage =
    backlog && typeof backlog.pending_v2_total === 'number' ? backlog.pending_v2_total : null;
  const pipelinePending =
    embedQueuePending !== null && embedQueuePending !== undefined
      ? embedQueuePending
      : embedQueuePipelineMessage
        ? null
        : pipelinePendingFromCoverage;
  const showOllamaQueueCard =
    pipelinePending !== null || Boolean(embedQueuePipelineMessage);

  return (
    <div className="space-y-6">
      {embedded ? null : <AdminBackLink />}
      {embedded ? null : (
        <div className="flex items-start gap-3">
          <Layers className="mt-1 h-6 w-6 shrink-0 text-brand" aria-hidden />
          <PageHeader
            as="h2"
            title="Tekstvektorer"
            description="Dekning og køstatus for tekstvektorer i document_chunks."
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
          <p className="text-sm text-muted-foreground">
            Generert {formatNbDate(initialData.generatedAt)}. Tallene er lesetilgang mot produksjonsdata.
          </p>

          {showOllamaQueueCard ? (
            <div
              className="rounded-xl border border-border bg-card p-4"
              data-testid="admin-embeddings-ollama-queue"
            >
              <h4 className="font-semibold text-foreground">Tjeneste for tekstvektorer</h4>
              {pipelinePending !== null ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  Kø for tekstvektorer (ventende tekstbiter):{' '}
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatInt(pipelinePending)}
                  </span>
                </p>
              ) : (
                <p className="mt-1 text-sm text-destructive" role="status">
                  {embedQueuePipelineMessage ??
                    'Kunne ikke lese køen for tekstvektorer.'}
                </p>
              )}
            </div>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-2">
            {initialData.v2 ? (
              <StatusGrid
                title="Tekstvektorer, versjon 2"
                dimension={initialData.v2.dimension}
                ready={initialData.v2.ready}
                pending={initialData.v2.pending}
                failed={initialData.v2.failed}
                extra={
                  <div className="space-y-2 text-sm text-muted-foreground">
                    <p>Uten v2-vektor: {formatInt(initialData.v2.missingVector)}</p>
                    <p>Siste v2-kjøring: {formatNbDate(initialData.v2.lastRunAt)}</p>
                    {pendingV2Total !== null ? (
                      <p>
                        Etterslep i databasen: {formatInt(pendingV2Total)} ventende tekstbiter
                      </p>
                    ) : null}
                  </div>
                }
              />
            ) : null}
          </div>

          {initialData.v2 && initialData.v2.models.length > 0 ? (
            <section className="space-y-3">
              <h3 className="text-lg font-semibold text-foreground">Modelltagger (v2)</h3>
              <AdminResponsiveDataTable
                data-testid="admin-embeddings-models-table"
                rows={initialData.v2.models}
                getRowKey={(row) => row.modelTag}
                columns={[
                  {
                    id: 'modelTag',
                    header: 'Modelltag',
                    mobileLabel: 'Modelltag',
                    cell: (row) => (
                      <span className="font-mono text-xs sm:text-sm">{row.modelTag}</span>
                    ),
                  },
                  {
                    id: 'chunkCount',
                    header: 'Tekstbiter',
                    mobileLabel: 'Tekstbiter',
                    headerClassName: 'text-right',
                    className: 'text-right tabular-nums',
                    cell: (row) => formatInt(row.chunkCount),
                  },
                ]}
              />
            </section>
          ) : null}

          {initialData.issues ? (
            <section className="space-y-3">
              <h3 className="text-lg font-semibold text-foreground">Saker uten tekstbiter</h3>
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-border bg-card p-4">
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Saker totalt
                  </dt>
                  <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">
                    {formatInt(initialData.issues.total)}
                  </dd>
                </div>
                <div className="rounded-xl border border-border bg-card p-4">
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Med tekstbiter
                  </dt>
                  <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">
                    {formatInt(initialData.issues.withChunks)}
                  </dd>
                </div>
                <div className="rounded-xl border border-border bg-card p-4">
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Uten tekstbiter
                  </dt>
                  <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">
                    {formatInt(initialData.issues.withoutChunks)}
                  </dd>
                </div>
                <div className="rounded-xl border border-border bg-card p-4">
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Andel uten
                  </dt>
                  <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">
                    {formatPercentShare(initialData.issues.shareWithoutChunks)}
                  </dd>
                </div>
              </dl>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}