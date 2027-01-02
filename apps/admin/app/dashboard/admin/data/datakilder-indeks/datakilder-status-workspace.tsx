'use client';

import type { ReactNode } from 'react';
import { AlertTriangle, ArrowRight, Database, Layers, Radar, RefreshCw, Search, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AdminEmbeddingCoverage } from '@/lib/admin/embeddings/coverage';
import type { AdminKildeOverview } from '@/lib/admin/kilder/overview';
import type { AdminDatakilderIndeksTabId } from '@/lib/admin/datakilder-indeks/navigation';
import type { DatakilderIndeksEmbedQueuePayload, DatakilderIndeksIngestionPayload, DatakilderIndeksMeilisearchPayload } from '@/lib/admin/datakilder-indeks/types';
import { summarizeEmbedQueue, summarizeIngestion, summarizeMeilisearch, summarizeV2Coverage, type DatakilderRead } from '@/lib/admin/datakilder-indeks/status-summary';
import { formatMediumDateTime } from '@/lib/format/date';
import { cn } from '@/lib/utils';

type Props = {
  sources: AdminKildeOverview;
  coverage: AdminEmbeddingCoverage;
  ingestion: DatakilderRead<DatakilderIndeksIngestionPayload>;
  queue: DatakilderRead<DatakilderIndeksEmbedQueuePayload>;
  meili: DatakilderRead<DatakilderIndeksMeilisearchPayload>;
  refreshing: boolean;
  onRefresh: () => void;
  onSelectTab: (tab: AdminDatakilderIndeksTabId) => void;
  onShowIngestion: () => void;
};

function count(value: number | null): string {
  return value === null ? 'Ukjent' : value.toLocaleString('nb-NO');
}
function date(value: string | null): string {
  return value && Number.isFinite(Date.parse(value)) ? formatMediumDateTime(value) || 'Ukjent' : 'Ukjent';
}
function StatusCard({ icon: Icon, title, testId, children, action, onAction, attention = false, className }: {
  icon: LucideIcon; title: string; testId: string; children: ReactNode;
  action: string; onAction: () => void; attention?: boolean; className?: string;
}) {
  return (
    <article data-testid={testId} className={cn(
      'flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-3 sm:p-4',
      attention && 'border-amber-500/50', className,
    )}>
      <h3 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground">
        <Icon className="h-5 w-5 shrink-0 text-brand" aria-hidden />
        <span className="min-w-0 break-words">{title}</span>
        {attention ? <AlertTriangle className="ml-auto h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" aria-label="Merknad" /> : null}
      </h3>
      <div className="min-w-0 flex-1 space-y-2 text-xs leading-relaxed text-muted-foreground">{children}</div>
      <Button type="button" variant="ghost" className="min-h-11 w-full justify-between whitespace-normal px-2 text-left text-xs sm:text-sm" onClick={onAction}>
        <span className="min-w-0 break-words">{action}</span>
        <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
      </Button>
    </article>
  );
}

function Stat({ label, value, testId, emphasis = false }: { label: string; value: string; testId?: string; emphasis?: boolean }) {
  return (
    <div className="min-w-0 rounded-xl bg-muted/40 p-2">
      <dt className="break-words text-xs text-muted-foreground">{label}</dt>
      <dd data-testid={testId} className={cn('mt-0.5 break-words font-semibold tabular-nums text-foreground', emphasis && 'text-amber-800 dark:text-amber-300')}>{value}</dd>
    </div>
  );
}

export function DatakilderStatusWorkspace({ sources, coverage, ingestion, queue, meili, refreshing, onRefresh, onSelectTab, onShowIngestion }: Props) {
  const ingest = summarizeIngestion(ingestion);
  const vectors = summarizeV2Coverage(coverage);
  const pipeline = summarizeEmbedQueue(queue);
  const search = summarizeMeilisearch(meili);
  const ingestionAttention = Boolean(ingest && (ingest.partial || ingest.down + ingest.degraded + ingest.notConfigured + ingest.warningCount > 0 || ingest.recentErrors === null || ingest.recentErrors > 0)) || ingestion.status === 'error';
  const vectorAttention = pipeline.state === 'error' || pipeline.service === 'unavailable' || (pipeline.state === 'ready' && pipeline.pending === null) ||
    Boolean(vectors && [vectors.failed, vectors.missingVector, vectors.withoutChunks].some((n) => n !== null && n > 0));
  const searchAttention = Boolean(search && search.failed > 0) || meili.status === 'error' || (meili.status === 'ready' && meili.data.status === 'error');
  const pipelineService = pipeline.state === 'not_configured' ? 'Ikke konfigurert'
    : pipeline.service === 'available' ? 'Svarte på helsesjekk'
      : pipeline.service === 'unavailable' ? 'Svarte ikke' : 'Ukjent';

  return (
    <section aria-label="Status for datagrunnlaget" data-testid="admin-datakilder-status-workspace" className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">Status for datagrunnlaget</h2>
          <p className="mt-1 text-xs text-muted-foreground">Siste tilgjengelige målinger. Oppdatering leser tall; den starter ingen jobber.</p>
        </div>
        <Button type="button" variant="outline" className="min-h-11" disabled={refreshing} onClick={onRefresh}>
          <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin motion-reduce:animate-none')} aria-hidden />
          {refreshing ? 'Laster målinger …' : 'Oppdater målinger'}
        </Button>
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)]">
        <StatusCard icon={Radar} title="Innhenting" testId="admin-datakilder-status-ingestion" action="Vis innhentingsdetaljer" onAction={onShowIngestion} attention={ingestionAttention}>
          {ingest ? (
            <>
              <p className="font-semibold text-foreground" data-testid="admin-datakilder-ingestion-health-count">
                {ingest.checked > 0 ? `${count(ingest.healthy)} av ${count(ingest.checked)} oppe` : 'Ingen tjenestemålinger'}
              </p>
              {ingest.partial ? <p className="font-medium text-amber-800 dark:text-amber-300">Delvis måling</p> : null}
              {ingest.followUp.length > 0 ? (
                <ul className="space-y-0.5 break-words text-foreground">
                  {ingest.followUp.map((row) => <li key={row.id}>{row.label}: {row.status === 'down' ? 'nede' : row.status === 'degraded' ? 'avvik' : 'ikke konfigurert'}</li>)}
                </ul>
              ) : null}
              <p data-testid="admin-datakilder-ingestion-error-count">
                {ingest.recentErrors === null ? ingest.crawlErrorsStatus === 'not_configured' ? 'Feilliste ikke konfigurert' : 'Nylige feil: ukjent'
                  : `${count(ingest.recentErrors)} feil i innlastet feilliste`}
              </p>
              {ingest.warningCount > 0 ? <p>{count(ingest.warningCount)} {ingest.warningCount === 1 ? 'merknad' : 'merknader'} i svaret</p> : null}
            </>
          ) : <p role="status">{ingestion.status === 'loading' ? 'Laster helsesjekk …' : 'Helsestatus ukjent'}</p>}
        </StatusCard>
        <StatusCard icon={Database} title="Kilder" testId="admin-datakilder-status-sources" action="Se kilder" onAction={() => onSelectTab('kilder')} attention={!sources.ready}>
          {sources.ready ? (
            <dl className="space-y-2">
              <div><dt>Siste tekstbit</dt><dd className="font-semibold text-foreground" data-testid="admin-datakilder-status-last-chunk">{date(sources.lastChunkAt)}</dd></div>
              <div><dt>Siste saksdokument</dt><dd className="text-foreground">{date(sources.lastIssueDocumentFetchAt)}</dd></div>
              <div><dt>Siste høringsdokument</dt><dd className="text-foreground">{date(sources.lastHearingDocumentUpdateAt)}</dd></div>
              <div><dt>Oversikt generert</dt><dd>{date(sources.generatedAt)}</dd></div>
            </dl>
          ) : <p role="status">Kildeoversikten er ikke tilgjengelig. Tidspunkt og tellinger er ukjent.</p>}
        </StatusCard>
        <StatusCard icon={Layers} title="Tekstvektorer v2" testId="admin-datakilder-status-embeddings" action="Se tekstvektorer" onAction={() => onSelectTab('embeddings')} attention={vectorAttention} className="col-span-2 sm:col-span-1">
          {vectors ? (
            <>
              <dl className="grid grid-cols-2 gap-1.5">
                <Stat label="Klar" value={count(vectors.ready)} testId="admin-datakilder-v2-ready" />
                <Stat label="Venter" value={count(vectors.pending)} testId="admin-datakilder-v2-pending" />
                <Stat label="Feilet" value={count(vectors.failed)} testId="admin-datakilder-v2-failed" emphasis={vectors.failed !== null && vectors.failed > 0} />
                <Stat label="Uten v2-vektor" value={count(vectors.missingVector)} testId="admin-datakilder-v2-missing" emphasis={vectors.missingVector !== null && vectors.missingVector > 0} />
              </dl>
              <p>Saker uten tekstbiter: <span className="font-medium text-foreground">{count(vectors.withoutChunks)}</span></p>
              <p>Oversikt generert: {date(coverage.generatedAt)}</p>
            </>
          ) : <p role="status">V2-dekning ukjent</p>}
          <div className="space-y-1 border-t border-border pt-2">
            <p>Tjeneste: <span className="font-medium text-foreground">{pipelineService}</span></p>
            <p>Pipeline-kø: <span className="font-medium text-foreground" data-testid="admin-datakilder-status-pipeline-pending">{count(pipeline.pending)}</span></p>
            {pipeline.queueMessage ? <p role="status">{pipeline.queueMessage}</p> : null}
          </div>
        </StatusCard>
        <StatusCard icon={Search} title="Tverrsøk" testId="admin-datakilder-status-meili" action="Se tverrsøk" onAction={() => onSelectTab('meilisearch')} attention={searchAttention} className="col-span-2 sm:col-span-1">
          {search ? (
            <>
              <p className="font-semibold text-foreground" data-testid="admin-datakilder-status-meili-measured">{search.total > 0 ? `${count(search.measured)} av ${count(search.total)} indeksstatistikker lastet` : 'Ingen indeksstatistikker'}</p>
              {search.failed > 0 ? <p className="text-amber-800 dark:text-amber-300">{count(search.failed)} {search.failed === 1 ? 'statistikkmåling feilet' : 'statistikkmålinger feilet'}</p> : null}
              <p>Indekserer blant målte: {count(search.indexing)}</p>
              <p>Nyeste målte indeksoppdatering: {date(search.lastSyncAt)}</p>
            </>
          ) : (
            <p role="status">{meili.status === 'loading' ? 'Laster indeksstatistikk …'
              : meili.status === 'ready' && meili.data.status === 'not_configured' ? 'Tverrsøk ikke konfigurert'
                : 'Indeksstatistikk ukjent'}</p>
          )}
        </StatusCard>
      </div>
    </section>
  );
}
