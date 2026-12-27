'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, Plus } from 'lucide-react';
import { AdminFormbricksSurveyDetail } from '@/components/admin/ops-tools/admin-formbricks-survey-detail';
import type {
  FormbricksPeriodDays,
  FormbricksSurveysPayload,
  FormbricksSurveyRow,
} from '@/components/admin/ops-tools/admin-formbricks-types';
import type { AdminOpsToolConfig } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type AdminFormbricksPanelProps = {
  tool: AdminOpsToolConfig;
  /** Kun E2E-harness — offentlige mock-ruter uten innlogging. */
  apiBase?: string;
};

export function AdminFormbricksPanel({
  tool,
  apiBase = '/api/admin/formbricks',
}: AdminFormbricksPanelProps) {
  const [loading, setLoading] = useState(true);
  const [payload, setPayload] = useState<FormbricksSurveysPayload | null>(null);
  const [selectedSurvey, setSelectedSurvey] = useState<FormbricksSurveyRow | null>(null);
  const [periodDays, setPeriodDays] = useState<FormbricksPeriodDays>(30);
  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createHeadline, setCreateHeadline] = useState('Hva lurer du på?');
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/surveys`);
      const data = (await res.json()) as FormbricksSurveysPayload;
      setPayload(data);
    } catch {
      setPayload({ error: 'Kunne ikke laste undersøkelser' });
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    void load();
    const interval = window.setInterval(() => {
      void load();
    }, 120_000);
    return () => window.clearInterval(interval);
  }, [load]);

  const appUrl =
    payload && 'appUrl' in payload && payload.appUrl
      ? payload.appUrl
      : tool.url ?? 'https://svar.heyklever.app';

  const createSurvey = async (event: FormEvent) => {
    event.preventDefault();
    setCreateError('');
    setCreateBusy(true);
    try {
      const res = await fetch(`${apiBase}/surveys`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: createName,
          openTextHeadline: createHeadline,
          type: 'app',
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        unsupported?: boolean;
        surveyId?: string;
      };
      if (!res.ok) {
        const suffix =
          json.unsupported === true
            ? ' Opprett undersøkelsen i Formbricks og lenk miljø-ID i miljøvariabler.'
            : '';
        setCreateError((json.error ?? 'Kunne ikke opprette utkast') + suffix);
        return;
      }
      setCreateOpen(false);
      setCreateName('');
      await load();
    } catch {
      setCreateError('Kunne ikke opprette utkast');
    } finally {
      setCreateBusy(false);
    }
  };

  if (selectedSurvey) {
    return (
      <AdminFormbricksSurveyDetail
        survey={selectedSurvey}
        appUrl={appUrl}
        apiBase={apiBase}
        periodDays={periodDays}
        onPeriodChange={setPeriodDays}
        onBack={() => setSelectedSurvey(null)}
        onRefreshList={() => void load()}
      />
    );
  }

  if (loading && !payload) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Laster undersøkelser …
      </p>
    );
  }

  if (payload && 'error' in payload && !('configured' in payload)) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6">
        <p className="text-sm text-destructive" role="alert">
          {payload.error}
        </p>
      </div>
    );
  }

  if (payload && 'configured' in payload && !payload.configured) {
    return <FormbricksUnconfiguredPanel tool={tool} appUrl={appUrl} />;
  }

  const surveys = payload && 'surveys' in payload ? payload.surveys : [];
  const listError = payload && 'error' in payload ? payload.error : null;
  const createSupported =
    payload &&
    'capabilities' in payload &&
    payload.capabilities?.capabilities.find((c) => c.id === 'create_survey')?.supported;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            {tool.label} ({tool.toolName})
          </h2>
          <p className="text-sm text-muted-foreground">{tool.description}</p>
          {payload && 'fetchedAt' in payload && payload.fetchedAt ? (
            <p className="text-xs text-muted-foreground">
              Sist oppdatert {new Date(payload.fetchedAt).toLocaleString('nb-NO')} (oppdateres
              automatisk)
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCreateOpen((open) => !open)}
            className={cn(
              'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium',
              VURDER_FOCUS_RING,
            )}
          >
            <Plus className="h-4 w-4" aria-hidden />
            Nytt utkast
          </button>
          <a
            href={appUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted/50',
              VURDER_FOCUS_RING,
            )}
          >
            <ExternalLink className="h-4 w-4" aria-hidden />
            Åpne Formbricks
          </a>
        </div>
      </div>

      {createOpen ? (
        <form
          onSubmit={(e) => void createSurvey(e)}
          className="space-y-3 rounded-xl border border-border bg-card p-4"
        >
          <p className="text-sm font-medium text-foreground">Opprett undersøkelse som utkast</p>
          {createSupported === false ? (
            <p className="text-xs text-muted-foreground">
              API-opprettelse er ikke tilgjengelig i dette miljøet. Bruk lenken til Formbricks.
            </p>
          ) : null}
          <label className="block text-sm">
            <span className="text-muted-foreground">Navn</span>
            <input
              required
              minLength={2}
              aria-label="Navn"
              value={createName}
              onChange={(e) => setCreateName(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3"
            />
          </label>
          <label className="block text-sm">
            <span className="text-muted-foreground">Første spørsmål (åpent tekstfelt)</span>
            <input
              value={createHeadline}
              onChange={(e) => setCreateHeadline(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3"
            />
          </label>
          {createError ? (
            <p className="text-sm text-destructive" role="alert">
              {createError}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={createBusy}
            className={cn(
              'inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-medium text-primary-foreground',
              VURDER_FOCUS_RING,
            )}
          >
            {createBusy ? 'Oppretter …' : 'Opprett utkast i Formbricks'}
          </button>
        </form>
      ) : null}

      {listError ? (
        <p className="text-sm text-destructive" role="alert">
          {listError}
        </p>
      ) : null}

      {surveys.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          Ingen undersøkelser funnet for dette miljøet.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/40">
              <tr>
                <th className="px-4 py-3 font-medium text-foreground">Navn</th>
                <th className="px-4 py-3 font-medium text-foreground">Status</th>
                <th className="px-4 py-3 font-medium text-foreground text-right">Svar</th>
              </tr>
            </thead>
            <tbody>
              {surveys.map((survey) => (
                <tr key={survey.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setSelectedSurvey(survey)}
                      className={cn(
                        'min-h-11 text-left font-medium text-brand underline-offset-2 hover:underline',
                        VURDER_FOCUS_RING,
                      )}
                    >
                      {survey.name}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{survey.statusLabel}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-foreground">
                    {survey.responseCount === null ? '—' : survey.responseCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <button
        type="button"
        onClick={() => void load()}
        className={cn(
          'inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium hover:bg-muted/50',
          VURDER_FOCUS_RING,
        )}
      >
        Oppdater nå
      </button>
    </div>
  );
}

function FormbricksUnconfiguredPanel({
  tool,
  appUrl,
}: {
  tool: AdminOpsToolConfig;
  appUrl: string;
}) {
  return (
    <div className="space-y-4 rounded-xl border border-dashed border-border bg-muted/20 p-6">
      <h2 className="text-sm font-semibold text-foreground">
        {tool.label} ({tool.toolName})
      </h2>
      <p className="text-sm text-muted-foreground">{tool.description}</p>
      <p className="text-sm text-muted-foreground">
        Sett server-miljøvariabelen{' '}
        <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
          FORMBRICKS_API_KEY
        </code>{' '}
        (og valgfritt{' '}
        <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
          FORMBRICKS_APP_URL
        </code>
        ,{' '}
        <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
          FORMBRICKS_ENVIRONMENT_ID
        </code>
        ) for å hente oversikt her. Nøkkelen leses kun på serveren og eksponeres aldri i
        nettleseren.
      </p>
      <a
        href={appUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted/50',
          VURDER_FOCUS_RING,
        )}
      >
        <ExternalLink className="h-4 w-4" aria-hidden />
        Åpne Formbricks
      </a>
    </div>
  );
}