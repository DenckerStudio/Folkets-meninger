'use client';

import { useCallback, useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type { AdminOpsToolConfig } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type SurveyRow = {
  id: string;
  name: string;
  status: string;
  statusLabel: string;
  responseCount: number | null;
};

type SurveysPayload =
  | {
      ok?: boolean;
      configured: boolean;
      appUrl: string;
      surveys: SurveyRow[];
      error?: string;
    }
  | { error: string };

type AdminFormbricksPanelProps = {
  tool: AdminOpsToolConfig;
};

export function AdminFormbricksPanel({ tool }: AdminFormbricksPanelProps) {
  const [loading, setLoading] = useState(true);
  const [payload, setPayload] = useState<SurveysPayload | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/formbricks/surveys');
      const data = (await res.json()) as SurveysPayload;
      setPayload(data);
    } catch {
      setPayload({ error: 'Kunne ikke laste undersøkelser' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const appUrl =
    payload && 'appUrl' in payload && payload.appUrl
      ? payload.appUrl
      : tool.url ?? 'https://svar.heyklever.app';

  if (loading) {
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

  const surveys = payload && 'surveys' in payload ? payload.surveys : [];
  const listError = payload && 'error' in payload ? payload.error : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            {tool.label} ({tool.toolName})
          </h2>
          <p className="text-sm text-muted-foreground">{tool.description}</p>
        </div>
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
                  <td className="px-4 py-3 text-foreground">{survey.name}</td>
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
        Oppdater liste
      </button>
    </div>
  );
}