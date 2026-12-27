'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import type { AdminOpsToolConfig } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type OverviewPayload =
  | {
      configured: boolean;
      adminUrl: string;
      bankId: string;
      health: { ok: boolean; status: string | null; error?: string } | null;
      banks: Array<{ id: string; name: string | null }>;
      banksError?: string;
    }
  | { error: string };

type RecallRow = {
  id: string;
  text: string;
  documentId: string | null;
};

type AdminHindsightPanelProps = {
  tool?: Pick<AdminOpsToolConfig, 'label' | 'toolName' | 'description'>;
};

const DEFAULT_HEADING = {
  label: 'AI-minne',
  toolName: 'Hindsight',
  description:
    'Søk i og legg til felles AI-minne for drift, produkt og redaksjon — kun for administratorer.',
};

export function AdminHindsightPanel({ tool }: AdminHindsightPanelProps) {
  const heading = tool ?? DEFAULT_HEADING;
  const searchParams = useSearchParams();
  const memoryFocusId = searchParams.get('minne')?.trim() ?? '';
  const memorySnippet = searchParams.get('minneUtdrag')?.trim() ?? '';
  const memoryDoc = searchParams.get('minneDokument')?.trim() ?? '';

  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<OverviewPayload | null>(null);

  const [recallQuery, setRecallQuery] = useState('');
  const [recallBusy, setRecallBusy] = useState(false);
  const [recallError, setRecallError] = useState('');
  const [recallResults, setRecallResults] = useState<RecallRow[]>([]);
  const [recallRan, setRecallRan] = useState(false);

  const [documentId, setDocumentId] = useState('');
  const [retainContent, setRetainContent] = useState('');
  const [retainBusy, setRetainBusy] = useState(false);
  const [retainError, setRetainError] = useState('');
  const [retainSuccess, setRetainSuccess] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/hindsight');
      const data = (await res.json()) as OverviewPayload;
      setOverview(data);
    } catch {
      setOverview({ error: 'Kunne ikke laste Hindsight-oversikt' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (!memoryFocusId) return;

    if (memorySnippet) {
      const preview =
        memorySnippet.split('\n')[0]?.trim().slice(0, 160) || 'Valgt minne fra søk';
      setRecallQuery(preview);
      setRecallError('');
      setRecallBusy(false);
      setRecallResults([
        {
          id: memoryFocusId,
          text: memorySnippet,
          documentId: memoryDoc || null,
        },
      ]);
      setRecallRan(true);
      return;
    }

    let cancelled = false;
    setRecallQuery('');
    setRecallError('');
    setRecallBusy(true);
    setRecallRan(false);
    void (async () => {
      try {
        const res = await fetch('/api/admin/hindsight/recall', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: memoryFocusId }),
        });
        const data = (await res.json()) as { error?: string; results?: RecallRow[] };
        if (cancelled) return;
        if (!res.ok) {
          setRecallError(data.error ?? 'Recall feilet');
          return;
        }
        const results = data.results ?? [];
        const focused = results.find((row) => row.id === memoryFocusId);
        setRecallResults(focused ? [focused, ...results.filter((row) => row.id !== memoryFocusId)] : results);
        setRecallRan(true);
      } catch {
        if (!cancelled) setRecallError('En feil oppstod ved søk');
      } finally {
        if (!cancelled) setRecallBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [memoryFocusId, memorySnippet, memoryDoc]);

  const adminUrl =
    overview && 'adminUrl' in overview && overview.adminUrl
      ? overview.adminUrl
      : 'https://hindsight.heyklever.app';

  const runRecall = async (event: FormEvent) => {
    event.preventDefault();
    setRecallError('');
    setRecallBusy(true);
    setRecallResults([]);
    setRecallRan(false);
    try {
      const res = await fetch('/api/admin/hindsight/recall', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: recallQuery }),
      });
      const data = (await res.json()) as { error?: string; results?: RecallRow[] };
      if (!res.ok) {
        setRecallError(data.error ?? 'Recall feilet');
        return;
      }
      setRecallResults(data.results ?? []);
      setRecallRan(true);
    } catch {
      setRecallError('En feil oppstod ved søk');
    } finally {
      setRecallBusy(false);
    }
  };

  const submitRetain = async (event: FormEvent) => {
    event.preventDefault();
    setRetainError('');
    setRetainSuccess('');
    setRetainBusy(true);
    try {
      const res = await fetch('/api/admin/hindsight/retain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: documentId.trim() || undefined,
          content: retainContent,
        }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setRetainError(data.error ?? 'Kunne ikke lagre');
        return;
      }
      setRetainSuccess(data.message ?? 'Lagret');
      setRetainContent('');
      setDocumentId('');
    } catch {
      setRetainError('En feil oppstod ved lagring');
    } finally {
      setRetainBusy(false);
    }
  };

  if (loading) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Laster {heading.toolName} …
      </p>
    );
  }

  if (overview && 'error' in overview && !('configured' in overview)) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6">
        <p className="text-sm text-destructive" role="alert">
          {overview.error}
        </p>
      </div>
    );
  }

  const configured = Boolean(overview && 'configured' in overview && overview.configured);
  const bankId =
    overview && 'bankId' in overview ? overview.bankId : 'folkets-meninger';
  const health =
    overview && 'health' in overview ? overview.health : null;
  const banks = overview && 'banks' in overview ? overview.banks : [];
  const banksError = overview && 'banksError' in overview ? overview.banksError : null;

  if (!configured) {
    return (
      <div className="space-y-4 rounded-xl border border-dashed border-border bg-muted/20 p-6">
        <h2 className="text-sm font-semibold text-foreground">
          {heading.label} ({heading.toolName})
        </h2>
        <p className="text-sm text-muted-foreground">{heading.description}</p>
        <p className="text-sm text-muted-foreground">
          Sett server-miljøvariablene{' '}
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
            HINDSIGHT_API_URL
          </code>{' '}
          og{' '}
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
            HINDSIGHT_API_KEY
          </code>{' '}
          for å koble admin-huben til Hindsight. Nøkkelen leses kun på serveren og eksponeres aldri i
          nettleseren.
        </p>
        <a
          href={adminUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted/50',
            VURDER_FOCUS_RING,
          )}
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
          Åpne Control Plane
        </a>
      </div>
    );
  }

  const healthLabel = health?.ok
    ? 'Frisk'
    : health?.error
      ? 'Utilgjengelig'
      : 'Ukjent status';

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            {heading.label} ({heading.toolName})
          </h2>
          <p className="text-sm text-muted-foreground">{heading.description}</p>
        </div>
        <a
          href={adminUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted/50',
            VURDER_FOCUS_RING,
          )}
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
          Åpne Control Plane
        </a>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatusCard title="Helse" value={healthLabel} variant={health?.ok ? 'ok' : 'warn'} />
        <StatusCard title="Aktiv bank" value={bankId} />
        <StatusCard
          title="Banker i API"
          value={banks.length > 0 ? String(banks.length) : banksError ? '—' : '0'}
        />
      </div>

      {health && !health.ok ? (
        <p className="text-sm text-destructive" role="alert">
          {health.error ?? 'Hindsight svarer ikke som forventet.'}
        </p>
      ) : null}

      {banksError ? (
        <p className="text-sm text-muted-foreground" role="status">
          {banksError}
        </p>
      ) : null}

      {banks.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/40">
              <tr>
                <th className="px-4 py-3 font-medium text-foreground">Bank-ID</th>
                <th className="px-4 py-3 font-medium text-foreground">Navn</th>
              </tr>
            </thead>
            <tbody>
              {banks.map((row) => (
                <tr key={row.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 font-mono text-xs text-foreground">{row.id}</td>
                  <td className="px-4 py-3 text-muted-foreground">{row.name ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <form
        onSubmit={(e) => void runRecall(e)}
        className="space-y-4 rounded-xl border border-border bg-card p-6"
      >
        <h3 className="text-sm font-semibold text-foreground">Søk i minnet (recall)</h3>
        <p className="text-sm text-muted-foreground">
          Skriv et spørsmål på norsk for å hente relevante fakta fra banken{' '}
          <span className="font-mono text-xs">{bankId}</span>.
        </p>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-foreground">Spørsmål</span>
          <textarea
            required
            value={recallQuery}
            onChange={(e) => setRecallQuery(e.target.value)}
            rows={3}
            placeholder="F.eks. Hva er reglene for avstemninger i admin?"
            className="min-h-11 rounded-lg border border-border bg-background px-3 py-2"
          />
        </label>
        {recallError ? (
          <p className="text-sm text-destructive" role="alert">
            {recallError}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={recallBusy || !health?.ok}
          className={cn(
            'inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground hover:bg-brand/90 disabled:opacity-60',
            VURDER_FOCUS_RING,
          )}
        >
          {recallBusy ? 'Søker …' : 'Søk'}
        </button>

        {recallResults.length > 0 ? (
          <ul className="space-y-3 border-t border-border pt-4">
            {recallResults.map((row) => (
              <li
                key={row.id}
                data-testid={row.id === memoryFocusId ? 'hindsight-focused-memory' : undefined}
                className={cn(
                  'rounded-lg border border-border bg-muted/20 p-4 text-sm',
                  row.id === memoryFocusId && 'ring-2 ring-brand/40',
                )}
              >
                <p className="whitespace-pre-wrap text-foreground">{row.text}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Kildedokument:{' '}
                  <span className="font-mono">{row.documentId ?? '—'}</span>
                </p>
              </li>
            ))}
          </ul>
        ) : recallRan && !recallBusy && !recallError ? (
          <p className="text-sm text-muted-foreground">Ingen treff for dette søket.</p>
        ) : null}
      </form>

      <form
        onSubmit={(e) => void submitRetain(e)}
        className="space-y-4 rounded-xl border border-border bg-card p-6"
      >
        <h3 className="text-sm font-semibold text-foreground">Legg til faktum (retain)</h3>
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-foreground">
          Aldri lagre passord, API-nøkler eller andre hemmeligheter i Hindsight.
        </p>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-foreground">Dokument-ID / tittel (valgfritt)</span>
          <input
            type="text"
            value={documentId}
            onChange={(e) => setDocumentId(e.target.value)}
            placeholder="admin-manual.poll-regler"
            className="min-h-11 rounded-lg border border-border bg-background px-3"
            autoComplete="off"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-foreground">Innhold</span>
          <textarea
            required
            value={retainContent}
            onChange={(e) => setRetainContent(e.target.value)}
            rows={5}
            placeholder="Kort faktum eller regel teamet bør huske …"
            className="min-h-11 rounded-lg border border-border bg-background px-3 py-2"
          />
        </label>
        {retainError ? (
          <p className="text-sm text-destructive" role="alert">
            {retainError}
          </p>
        ) : null}
        {retainSuccess ? (
          <p className="text-sm text-brand" role="status">
            {retainSuccess}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={retainBusy || !health?.ok}
          className={cn(
            'inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground hover:bg-brand/90 disabled:opacity-60',
            VURDER_FOCUS_RING,
          )}
        >
          {retainBusy ? 'Lagrer …' : 'Lagre i Hindsight'}
        </button>
      </form>

      <button
        type="button"
        onClick={() => void loadOverview()}
        className={cn(
          'inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium hover:bg-muted/50',
          VURDER_FOCUS_RING,
        )}
      >
        Oppdater status
      </button>
    </div>
  );
}

function StatusCard({
  title,
  value,
  variant = 'neutral',
}: {
  title: string;
  value: string;
  variant?: 'ok' | 'warn' | 'neutral';
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <p
        className={cn(
          'mt-1 text-lg font-semibold',
          variant === 'ok' && 'text-brand',
          variant === 'warn' && 'text-destructive',
          variant === 'neutral' && 'text-foreground',
        )}
      >
        {value}
      </p>
    </div>
  );
}