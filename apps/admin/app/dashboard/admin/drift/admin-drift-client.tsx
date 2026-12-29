'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { formatN8nExecutionStatusLabel, formatDriftServiceAvailabilityLabel } from '@/lib/admin/drift/status-labels';
import { datakilderIndeksHref } from '@/lib/admin/datakilder-indeks/navigation';
import { AdminUptimeServiceStrip } from '@/components/admin/drift/admin-uptime-service-strip';
import type {
  DriftBeszelPayload,
  DriftGlitchTipIssue,
  DriftGlitchTipIssuesPayload,
  DriftGpuPayload,
  DriftLocalAiPayload,
  DriftN8nAutomationsPayload,
  DriftUptimePayload,
  GlitchTipProjectFilter,
} from '@/lib/admin/drift/types';
import type { DriftServiceCard } from '@/lib/admin/drift/types';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { AdminInView } from '@/components/admin/animated/in-view';
import { AdminMagicCard } from '@/components/admin/animated/magic-card';
import { cn } from '@/lib/utils';
import { formatDate } from '@/lib/format/date';

type GenericLoad<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: T };

export type DriftE2eSeed = {
  uptime?: DriftUptimePayload;
  glitchtip?: DriftGlitchTipIssuesPayload;
  n8n?: DriftN8nAutomationsPayload;
  beszel?: DriftBeszelPayload;
  gpu?: DriftGpuPayload;
  localAi?: DriftLocalAiPayload;
};

type Props = {
  serviceCards: DriftServiceCard[];
  apiBasePath?: string;
  e2eSeed?: DriftE2eSeed;
};

function seededLoad<T>(seed: T | undefined): GenericLoad<T> {
  if (seed) return { status: 'ready', data: seed };
  return { status: 'loading' };
}

function formatWhen(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return formatDate(date, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function IntegrationShell({
  title,
  description,
  children,
  testId,
  sectionId,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  testId: string;
  sectionId?: string;
}) {
  return (
    <AdminInView as="section" id={sectionId} data-testid={testId} once>
      <AdminMagicCard className="space-y-3 rounded-xl shadow-sm">
        <div className="space-y-3 p-4 sm:p-6">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-foreground">{title}</h2>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
          {children}
        </div>
      </AdminMagicCard>
    </AdminInView>
  );
}

export function AdminDriftClient({
  serviceCards,
  apiBasePath = '/api/admin/drift',
  e2eSeed,
}: Props) {
  const [glitchFilter, setGlitchFilter] = useState<GlitchTipProjectFilter>('alle');
  const [glitchSort, setGlitchSort] = useState<'sist' | 'brukere'>('sist');
  const [glitchState, setGlitchState] = useState<GenericLoad<DriftGlitchTipIssuesPayload>>(() =>
    seededLoad(e2eSeed?.glitchtip),
  );
  const [n8nState, setN8nState] = useState<GenericLoad<DriftN8nAutomationsPayload>>(() =>
    seededLoad(e2eSeed?.n8n),
  );
  const [beszelState, setBeszelState] = useState<GenericLoad<DriftBeszelPayload>>(() =>
    seededLoad(e2eSeed?.beszel),
  );
  const [gpuState, setGpuState] = useState<GenericLoad<DriftGpuPayload>>(() => seededLoad(e2eSeed?.gpu));
  const [glitchActionError, setGlitchActionError] = useState<string | null>(null);
  const [localAiState, setLocalAiState] = useState<GenericLoad<DriftLocalAiPayload>>(() =>
    seededLoad(e2eSeed?.localAi),
  );
  const [rescoreBusy, setRescoreBusy] = useState(false);
  const [rescoreMessage, setRescoreMessage] = useState<string | null>(null);

  const loadGlitch = useCallback(async () => {
    setGlitchState({ status: 'loading' });
    try {
      const res = await fetch(`${apiBasePath}/glitchtip/issues?prosjekt=${glitchFilter}`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        setGlitchState({ status: 'error', message: 'Kunne ikke laste GlitchTip.' });
        return;
      }
      setGlitchState({ status: 'ready', data: (await res.json()) as DriftGlitchTipIssuesPayload });
    } catch {
      setGlitchState({ status: 'error', message: 'Kunne ikke laste GlitchTip.' });
    }
  }, [apiBasePath, glitchFilter]);

  const loadN8n = useCallback(async () => {
    setN8nState({ status: 'loading' });
    try {
      const res = await fetch(`${apiBasePath}/n8n/automations`, { cache: 'no-store' });
      if (!res.ok) {
        setN8nState({ status: 'error', message: 'Kunne ikke laste n8n.' });
        return;
      }
      setN8nState({ status: 'ready', data: (await res.json()) as DriftN8nAutomationsPayload });
    } catch {
      setN8nState({ status: 'error', message: 'Kunne ikke laste n8n.' });
    }
  }, [apiBasePath]);

  const loadBeszel = useCallback(async () => {
    setBeszelState({ status: 'loading' });
    try {
      const res = await fetch(`${apiBasePath}/beszel`, { cache: 'no-store' });
      if (!res.ok) {
        setBeszelState({ status: 'error', message: 'Kunne ikke laste Beszel.' });
        return;
      }
      setBeszelState({ status: 'ready', data: (await res.json()) as DriftBeszelPayload });
    } catch {
      setBeszelState({ status: 'error', message: 'Kunne ikke laste Beszel.' });
    }
  }, [apiBasePath]);

  const loadGpu = useCallback(async () => {
    setGpuState({ status: 'loading' });
    try {
      const res = await fetch(`${apiBasePath}/gpu`, { cache: 'no-store' });
      if (!res.ok) {
        setGpuState({ status: 'error', message: 'Kunne ikke laste GPU-metrics.' });
        return;
      }
      setGpuState({ status: 'ready', data: (await res.json()) as DriftGpuPayload });
    } catch {
      setGpuState({ status: 'error', message: 'Kunne ikke laste GPU-metrics.' });
    }
  }, [apiBasePath]);

  const loadLocalAi = useCallback(async () => {
    setLocalAiState({ status: 'loading' });
    try {
      const res = await fetch(`${apiBasePath}/local-ai`, { cache: 'no-store' });
      if (!res.ok) {
        setLocalAiState({ status: 'error', message: 'Kunne ikke laste lokal AI.' });
        return;
      }
      setLocalAiState({ status: 'ready', data: (await res.json()) as DriftLocalAiPayload });
    } catch {
      setLocalAiState({ status: 'error', message: 'Kunne ikke laste lokal AI.' });
    }
  }, [apiBasePath]);

  useEffect(() => {
    if (e2eSeed?.glitchtip) return;
    void loadGlitch();
  }, [e2eSeed?.glitchtip, loadGlitch]);

  useEffect(() => {
    if (e2eSeed?.n8n) return;
    void loadN8n();
  }, [e2eSeed?.n8n, loadN8n]);

  useEffect(() => {
    if (e2eSeed?.beszel) return;
    void loadBeszel();
  }, [e2eSeed?.beszel, loadBeszel]);

  useEffect(() => {
    if (e2eSeed?.gpu) return;
    void loadGpu();
  }, [e2eSeed?.gpu, loadGpu]);

  useEffect(() => {
    if (e2eSeed?.localAi) return;
    void loadLocalAi();
  }, [e2eSeed?.localAi, loadLocalAi]);

  const sortedGlitchIssues = useMemo(() => {
    if (glitchState.status !== 'ready' || glitchState.data.status !== 'ready') return [];
    const list = [...glitchState.data.issues];
    if (glitchSort === 'brukere') {
      list.sort((a, b) => b.userCount - a.userCount || b.eventCount - a.eventCount);
    } else {
      list.sort((a, b) => {
        const ta = a.lastSeen ? Date.parse(a.lastSeen) : 0;
        const tb = b.lastSeen ? Date.parse(b.lastSeen) : 0;
        return tb - ta;
      });
    }
    return list;
  }, [glitchSort, glitchState]);

  const updateGlitchIssue = async (issue: DriftGlitchTipIssue, disposition: 'resolved' | 'ignored') => {
    setGlitchActionError(null);
    const res = await fetch(`${apiBasePath}/glitchtip/issues/${encodeURIComponent(issue.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ disposition }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setGlitchActionError(body.error ?? 'Kunne ikke oppdatere feilen i GlitchTip.');
      return;
    }
    void loadGlitch();
  };

  const rerunWorkflow = async (workflowId: string) => {
    const res = await fetch(
      `${apiBasePath}/n8n/workflows/${encodeURIComponent(workflowId)}/rerun`,
      { method: 'POST' },
    );
    if (res.ok) void loadN8n();
  };

  const rescoreInbox = async () => {
    setRescoreBusy(true);
    setRescoreMessage(null);
    try {
      const res = await fetch(`${apiBasePath}/local-ai/rescore-inbox`, { method: 'POST' });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        scoredCount?: number;
        usedLocalAiCount?: number;
        persistedCount?: number;
        failedCount?: number;
      };
      if (!res.ok) {
        setRescoreMessage(body.error ?? 'Kunne ikke kjøre rescoring.');
        return;
      }
      setRescoreMessage(
        `Lagret interessscore for ${body.persistedCount ?? body.scoredCount ?? 0} utkast · lokal AI: ${body.usedLocalAiCount ?? 0}${body.failedCount ? ` · feilet: ${body.failedCount}` : ''}.`,
      );
    } catch {
      setRescoreMessage('Kunne ikke kjøre rescoring.');
    } finally {
      setRescoreBusy(false);
    }
  };

  return (
    <div className="min-w-0 space-y-6">
      <AdminUptimeServiceStrip
        fetchPath={`${apiBasePath}/uptime`}
        showDriftLink={false}
        initialPayload={e2eSeed?.uptime}
      />

      <IntegrationShell
        testId="admin-drift-services"
        title="Tjenester"
        description="Korte statuskort med lenke til container-logger i Dozzle (ingen iframe)."
      >
        <ul className="grid gap-3 sm:grid-cols-2">
          {serviceCards.map((card) => (
            <li
              key={card.id}
              className="flex min-h-28 flex-col justify-between rounded-lg border border-border bg-muted/10 p-3"
            >
              <div>
                <p className="font-medium text-foreground">{card.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">{card.description}</p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {card.dozzleHref ? (
                  <a
                    href={card.dozzleHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      'inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted/40',
                      VURDER_FOCUS_RING,
                    )}
                  >
                    Åpne container-logger
                  </a>
                ) : (
                  <span className="text-xs text-muted-foreground">Dozzle ikke konfigurert</span>
                )}
                {card.externalAdminHref ? (
                  <a
                    href={card.externalAdminHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      'inline-flex min-h-11 items-center gap-1 text-xs font-medium text-brand hover:underline',
                      VURDER_FOCUS_RING,
                    )}
                  >
                    Ekstern admin
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </IntegrationShell>

      <IntegrationShell
        sectionId="admin-drift-glitchtip"
        testId="admin-drift-glitchtip"
        title="GlitchTip"
        description="Uløste feil — marker som løst eller ignorer uten å forlate admin."
      >
        <div className="flex flex-wrap gap-2">
          {(['alle', 'fm-web', 'fm-admin'] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setGlitchFilter(value)}
              className={cn(
                'inline-flex min-h-11 items-center rounded-lg border px-3 text-sm',
                VURDER_FOCUS_RING,
                glitchFilter === value
                  ? 'border-brand/40 bg-brand/5 text-foreground'
                  : 'border-border text-muted-foreground',
              )}
            >
              {value === 'alle' ? 'Alle' : value}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setGlitchSort((prev) => (prev === 'sist' ? 'brukere' : 'sist'))}
            className={cn(
              'inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-sm text-muted-foreground',
              VURDER_FOCUS_RING,
            )}
          >
            Sorter: {glitchSort === 'sist' ? 'siste hendelse' : 'antall brukere'}
          </button>
          <button
            type="button"
            onClick={() => void loadGlitch()}
            className={cn(
              'inline-flex min-h-11 items-center gap-1 rounded-lg border border-border px-3 text-sm',
              VURDER_FOCUS_RING,
            )}
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
            Oppdater
          </button>
        </div>
        {glitchState.status === 'loading' ? (
          <p className="text-sm text-muted-foreground">Laster feil …</p>
        ) : null}
        {glitchState.status === 'error' ? (
          <p className="text-sm text-destructive">{glitchState.message}</p>
        ) : null}
        {glitchState.status === 'ready' && glitchState.data.status === 'not_configured' ? (
          <p className="text-sm text-muted-foreground">
            GlitchTip API er ikke konfigurert (GLITCHTIP_API_TOKEN og
            GLITCHTIP_ORGANIZATION_SLUG).
          </p>
        ) : null}
        {glitchState.status === 'ready' && glitchState.data.status === 'unavailable' ? (
          <p className="text-sm text-destructive">{glitchState.data.message}</p>
        ) : null}
        {glitchActionError ? (
          <p className="text-sm text-destructive" data-testid="admin-drift-glitchtip-action-error">
            {glitchActionError}
          </p>
        ) : null}
        {glitchState.status === 'ready' && glitchState.data.status === 'ready' ? (
          <div className="space-y-2">
            {sortedGlitchIssues.length === 0 ? (
              <p className="text-sm text-muted-foreground">Ingen uløste feil for filteret.</p>
            ) : (
              <ul className="space-y-2">
                {sortedGlitchIssues.map((issue) => (
                  <li
                    key={issue.id}
                    data-testid={`admin-drift-glitchtip-issue-${issue.id}`}
                    className="rounded-lg border border-border p-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-foreground">{issue.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {issue.projectLabel} · {issue.userCount} brukere · {issue.eventCount}{' '}
                          hendelser · sist {formatWhen(issue.lastSeen)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void updateGlitchIssue(issue, 'resolved')}
                          className={cn(
                            'inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-xs font-medium',
                            VURDER_FOCUS_RING,
                          )}
                        >
                          Marker løst
                        </button>
                        <button
                          type="button"
                          onClick={() => void updateGlitchIssue(issue, 'ignored')}
                          className={cn(
                            'inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-xs font-medium',
                            VURDER_FOCUS_RING,
                          )}
                        >
                          Ignorer
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </IntegrationShell>

      <IntegrationShell
        testId="admin-drift-n8n"
        title="Automatiseringer (n8n)"
        description="Kun allowlistede Folkets Meninger-workflows (uten Personlig / FRID IKS)."
      >
        {n8nState.status === 'loading' ? (
          <p className="text-sm text-muted-foreground">Laster n8n …</p>
        ) : null}
        {n8nState.status === 'error' ? (
          <p className="text-sm text-destructive">{n8nState.message}</p>
        ) : null}
        {n8nState.status === 'ready' && n8nState.data.status === 'not_configured' ? (
          <p className="text-sm text-muted-foreground">n8n API mangler (N8N_API_KEY).</p>
        ) : null}
        {n8nState.status === 'ready' && n8nState.data.status === 'unavailable' ? (
          <p className="text-sm text-destructive">{n8nState.data.message}</p>
        ) : null}
        {n8nState.status === 'ready' && n8nState.data.status === 'ready' ? (
          <ul className="space-y-2">
            {n8nState.data.workflows.map((row) => (
              <li
                key={row.id}
                data-testid={`admin-drift-n8n-row-${row.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">{row.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {row.latestRun
                      ? formatN8nExecutionStatusLabel(row.latestRun.status)
                      : row.active
                        ? 'Aktiv'
                        : 'Inaktiv'}
                    {row.latestRun?.errorMessage ? ` · ${row.latestRun.errorMessage}` : ''}
                  </p>
                </div>
                {row.canManualRerun ? (
                  <button
                    type="button"
                    data-testid={`admin-drift-n8n-rerun-${row.id}`}
                    onClick={() => void rerunWorkflow(row.id)}
                    className={cn(
                      'inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-xs font-medium',
                      VURDER_FOCUS_RING,
                    )}
                  >
                    Kjør på nytt
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </IntegrationShell>

      <IntegrationShell
        testId="admin-drift-beszel"
        title="Server og GPU"
        description="Beszel for CPU, RAM og disk — gpu-exporter for VRAM og temperatur."
      >
        {beszelState.status === 'loading' ? (
          <p className="text-sm text-muted-foreground">Laster Beszel …</p>
        ) : null}
        {beszelState.status === 'error' ? (
          <p className="text-sm text-destructive">{beszelState.message}</p>
        ) : null}
        {beszelState.status === 'ready' &&
        (beszelState.data.status === 'not_configured' || beszelState.data.status === 'unavailable') ? (
          <p
            className={cn(
              'text-sm',
              beszelState.data.status === 'unavailable' ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {beszelState.data.message}
          </p>
        ) : null}
        <div className="grid gap-3 lg:grid-cols-2">
          <ul className="space-y-2 rounded-lg border border-border p-3" data-testid="admin-drift-beszel-hosts">
            <p className="text-sm font-semibold text-foreground">Servere (Beszel)</p>
            {beszelState.status === 'ready' && beszelState.data.status === 'ready' ? (
              beszelState.data.hosts.map((host) => (
                <li key={host.id} className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">{host.name}</span> · CPU{' '}
                  {host.cpuPercent ?? '—'}%
                  {host.ramUsedPercent != null
                    ? ` · RAM ${host.ramUsedPercent}%`
                    : host.ramUsedGiB != null && host.ramTotalGiB != null
                      ? ` · RAM ${host.ramUsedGiB}/${host.ramTotalGiB} GiB`
                    : ''}
                  {host.diskUsedPercent != null ? ` · Disk ${host.diskUsedPercent}%` : ''}
                </li>
              ))
            ) : (
              <li className="text-sm text-muted-foreground">—</li>
            )}
          </ul>
          <ul className="space-y-2 rounded-lg border border-border p-3" data-testid="admin-drift-gpu">
            <p className="text-sm font-semibold text-foreground">GPU (eksportør)</p>
            {gpuState.status === 'loading' ? (
              <li className="text-sm text-muted-foreground">Laster GPU …</li>
            ) : null}
            {gpuState.status === 'error' ? (
              <li className="text-sm text-destructive">{gpuState.message}</li>
            ) : null}
            {gpuState.status === 'ready' && gpuState.data.status === 'not_configured' ? (
              <li className="text-sm text-muted-foreground">{gpuState.data.message}</li>
            ) : null}
            {gpuState.status === 'ready' && gpuState.data.status === 'unavailable' ? (
              <li className="text-sm text-destructive">{gpuState.data.message}</li>
            ) : null}
            {gpuState.status === 'ready' && gpuState.data.status === 'ready'
              ? gpuState.data.gpus.map((gpu) => (
                  <li key={gpu.name} className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">{gpu.name}</span>
                    {gpu.vramUsedMiB != null && gpu.vramTotalMiB != null
                      ? ` · VRAM ${gpu.vramUsedMiB}/${gpu.vramTotalMiB} MiB`
                      : ' · VRAM —'}
                    {gpu.temperatureC != null ? ` · ${gpu.temperatureC} °C` : ''}
                  </li>
                ))
              : null}
          </ul>
        </div>
      </IntegrationShell>

      <IntegrationShell
        testId="admin-drift-local-ai"
        title="Lokal AI"
        description="Intern status — ikke eksponert til sluttbrukere."
      >
        {localAiState.status === 'loading' ? (
          <p className="text-sm text-muted-foreground">Laster lokal AI …</p>
        ) : null}
        {localAiState.status === 'error' ? (
          <p className="text-sm text-destructive">{localAiState.message}</p>
        ) : null}
        {localAiState.status === 'ready' && localAiState.data.status === 'not_configured' ? (
          <p className="text-sm text-muted-foreground">
            Lokal AI er ikke konfigurert (ANSWER_LLM_URL / OLLAMA_BASE_URL).
          </p>
        ) : null}
        {localAiState.status === 'ready' && localAiState.data.status === 'unavailable' ? (
          <p className="text-sm text-destructive">{localAiState.data.message}</p>
        ) : null}
        {localAiState.status === 'ready' && localAiState.data.status === 'ready' ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Kø AI-sammendrag:{' '}
              {localAiState.data.pipelineHealthError ? (
                <span className="text-destructive">Kunne ikke lese pipeline-kø</span>
              ) : (
                <span className="tabular-nums text-foreground">
                  {localAiState.data.summaryQueuePending ?? '—'}
                </span>
              )}
              {' · '}
              <Link
                href={datakilderIndeksHref('embeddings')}
                className="text-brand underline-offset-4 hover:underline"
              >
                Tekstvektor-kø
              </Link>
              :{' '}
              {localAiState.data.pipelineHealthError ? (
                <span className="text-destructive">Kunne ikke lese pipeline-kø</span>
              ) : (
                <span className="tabular-nums text-foreground">
                  {localAiState.data.embeddingQueuePending ?? '—'}
                </span>
              )}
            </p>
            <ul className="space-y-2">
              {localAiState.data.models.map((model) => (
                <li
                  key={model.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm"
                >
                  <span className="font-medium text-foreground">{model.label}</span>
                  <span className="text-muted-foreground">
                    {formatDriftServiceAvailabilityLabel({
                      configured: model.configured,
                      available: model.available,
                      latencyMs: model.latencyMs,
                    })}
                  </span>
                </li>
              ))}
            </ul>
            {localAiState.data.canRescoreInbox ? (
              <button
                type="button"
                disabled={rescoreBusy}
                data-testid="admin-drift-local-ai-rescore"
                onClick={() => void rescoreInbox()}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground disabled:opacity-50',
                  VURDER_FOCUS_RING,
                )}
              >
                {rescoreBusy ? 'Scorer …' : 'Kjør lokal rescoring av innboks'}
              </button>
            ) : null}
            {rescoreMessage ? (
              <p className="text-sm text-muted-foreground" role="status">
                {rescoreMessage}
              </p>
            ) : null}
          </div>
        ) : null}
      </IntegrationShell>
    </div>
  );
}