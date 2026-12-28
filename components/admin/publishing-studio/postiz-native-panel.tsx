'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ExternalLink, Loader2, RefreshCw } from 'lucide-react';
import type { PostizStudioOverview } from '@/lib/admin/publishing-studio/postiz-studio-overview';
import type { PublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';
import { Button } from '@/components/ui/button';
import { AdminResponsiveDataTable } from '@/components/admin/responsive-data-table';

type Props = {
  capabilities: PublishingStudioCapabilities;
  apiPath?: string;
};

export function PostizNativePanel({
  capabilities,
  apiPath = '/api/admin/publishing-studio/postiz-overview',
}: Props) {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<PostizStudioOverview | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(apiPath, { cache: 'no-store' });
      const json = (await res.json()) as { overview?: PostizStudioOverview; error?: string };
      if (json.overview) {
        setOverview(json.overview);
      } else {
        setOverview({
          ok: false,
          configured: true,
          error: json.error ?? 'Kunne ikke laste Postiz-status.',
        });
      }
    } catch {
      setOverview({
        ok: false,
        configured: true,
        error: 'Kunne ikke nå Postiz-oversikten.',
      });
    } finally {
      setLoading(false);
    }
  }, [apiPath]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Laster Postiz-kø …
      </p>
    );
  }

  if (!overview) {
    return null;
  }

  if (!overview.ok) {
    return (
      <div
        className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-foreground"
        role="alert"
        data-testid="postiz-native-error"
      >
        <p className="font-medium">Postiz er utilgjengelig</p>
        <p className="mt-1 text-muted-foreground">{overview.error}</p>
        <Button type="button" variant="outline" className="mt-3 min-h-11 gap-2" onClick={() => void load()}>
          <RefreshCw className="size-4" aria-hidden />
          Prøv igjen
        </Button>
      </div>
    );
  }

  if (!overview.configured) {
    return (
      <p className="rounded-xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
        Postiz API er ikke konfigurert. Sett <code className="text-xs">POSTIZ_API_URL</code>,{' '}
        <code className="text-xs">POSTIZ_API_KEY</code> og integrasjons-id for X og Bluesky. Lokale
        utkast og utkastkø fungerer uansett.
      </p>
    );
  }

  return (
    <div className="space-y-4" data-testid="postiz-native-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">Postiz-kø og kanaler</h3>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" className="min-h-11 gap-2" onClick={() => void load()}>
            <RefreshCw className="size-4" aria-hidden />
            Oppdater
          </Button>
          {capabilities.some.postizAdminUrl ? (
            <a
              href={capabilities.some.postizAdminUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-3 text-sm font-medium hover:bg-muted"
            >
              Åpne Postiz
              <ExternalLink className="size-4" aria-hidden />
            </a>
          ) : null}
        </div>
      </div>

      <ul className="flex flex-wrap gap-2 text-sm">
        {overview.channels.map((row) => (
          <li
            key={row.channel}
            className={
              row.syncConfigured
                ? 'rounded-lg border border-border bg-card px-3 py-2'
                : 'rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2'
            }
          >
            <span className="font-medium text-foreground">{row.label}</span>
            <span className="ml-2 text-muted-foreground">
              {row.syncConfigured ? 'API klar' : 'Mangler integrasjon'}
            </span>
          </li>
        ))}
      </ul>

      {overview.errors.length > 0 ? (
        <div
          className="flex gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm"
          role="alert"
        >
          <AlertTriangle className="size-5 shrink-0 text-destructive" aria-hidden />
          <div>
            <p className="font-medium text-foreground">
              {overview.errors.length} innlegg med feil i Postiz
            </p>
            <ul className="mt-1 list-disc pl-5 text-muted-foreground">
              {overview.errors.slice(0, 5).map((row) => (
                <li key={row.postId}>
                  {row.title}
                  {row.scheduledLabel ? ` · ${row.scheduledLabel}` : ''}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {overview.queue.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          Ingen innlegg i valgt periode.
        </p>
      ) : (
        <AdminResponsiveDataTable
          data-testid="postiz-native-queue"
          rows={overview.queue}
          getRowKey={(row) => row.postId}
          columns={[
            {
              id: 'title',
              header: 'Innlegg',
              mobileLabel: 'Innlegg',
              cell: (row) => row.title,
            },
            {
              id: 'channel',
              header: 'Kanal',
              mobileLabel: 'Kanal',
              cell: (row) => row.channelLabel ?? '—',
            },
            {
              id: 'state',
              header: 'Status',
              mobileLabel: 'Status',
              cell: (row) => (row.hasError ? 'Feil' : row.state),
            },
            {
              id: 'time',
              header: 'Tid',
              mobileLabel: 'Tid',
              cell: (row) => row.scheduledLabel ?? '—',
            },
          ]}
        />
      )}
    </div>
  );
}