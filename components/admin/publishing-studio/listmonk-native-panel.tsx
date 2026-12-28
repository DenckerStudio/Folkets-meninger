'use client';

import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Loader2, RefreshCw } from 'lucide-react';
import type { ListmonkStudioOverview } from '@/lib/admin/publishing-studio/listmonk-studio-overview';
import type { PublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';
import { Button } from '@/components/ui/button';
import { AdminResponsiveDataTable } from '@/components/admin/responsive-data-table';
import { formatScheduledAtNb } from '@/lib/admin/publishing-studio/draft-state';

type Props = {
  capabilities: PublishingStudioCapabilities;
  apiPath?: string;
};

export function ListmonkNativePanel({
  capabilities,
  apiPath = '/api/admin/publishing-studio/listmonk-overview',
}: Props) {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<ListmonkStudioOverview | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(apiPath, { cache: 'no-store' });
      const json = (await res.json()) as { overview?: ListmonkStudioOverview; error?: string };
      if (json.overview) {
        setOverview(json.overview);
      } else {
        setOverview({
          ok: false,
          configured: true,
          error: json.error ?? 'Kunne ikke laste Listmonk-status.',
        });
      }
    } catch {
      setOverview({
        ok: false,
        configured: true,
        error: 'Kunne ikke nå Listmonk-oversikten.',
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
        Laster nyhetsbrev-status …
      </p>
    );
  }

  if (!overview) {
    return null;
  }

  if (!overview.ok) {
    return (
      <div
        className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm"
        role="alert"
        data-testid="listmonk-native-error"
      >
        <p className="font-medium text-foreground">Listmonk er utilgjengelig</p>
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
        Listmonk API er ikke konfigurert. Ukens mal og utkastkø fungerer lokalt; sett{' '}
        <code className="text-xs">LISTMONK_API_URL</code> og{' '}
        <code className="text-xs">LISTMONK_API_KEY</code> for abonnent- og kampanjestatus.
      </p>
    );
  }

  return (
    <div className="space-y-4" data-testid="listmonk-native-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">Nyhetsbrev (Listmonk)</h3>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" className="min-h-11 gap-2" onClick={() => void load()}>
            <RefreshCw className="size-4" aria-hidden />
            Oppdater
          </Button>
          {capabilities.newsletter.listmonkAdminUrl ? (
            <a
              href={capabilities.newsletter.listmonkAdminUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-3 text-sm font-medium hover:bg-muted"
            >
              Åpne Listmonk
              <ExternalLink className="size-4" aria-hidden />
            </a>
          ) : null}
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        <span className="font-medium text-foreground">{overview.subscriberTotal}</span> aktive
        abonnenter på tvers av lister (fra Listmonk).
      </p>

      {overview.lists.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          Ingen lister returnert.
        </p>
      ) : (
        <AdminResponsiveDataTable
          data-testid="listmonk-native-lists"
          rows={overview.lists}
          getRowKey={(row) => String(row.id)}
          columns={[
            {
              id: 'name',
              header: 'Liste',
              mobileLabel: 'Liste',
              cell: (row) => row.name,
            },
            {
              id: 'count',
              header: 'Abonnenter',
              mobileLabel: 'Abonnenter',
              cell: (row) => String(row.subscriberCount),
            },
            {
              id: 'type',
              header: 'Type',
              mobileLabel: 'Type',
              cell: (row) => row.type ?? '—',
            },
          ]}
        />
      )}

      <h4 className="text-sm font-medium text-foreground">Siste kampanjer</h4>
      {overview.campaigns.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          Ingen kampanjer ennå.
        </p>
      ) : (
        <AdminResponsiveDataTable
          data-testid="listmonk-native-campaigns"
          rows={overview.campaigns}
          getRowKey={(row) => String(row.id)}
          columns={[
            {
              id: 'name',
              header: 'Kampanje',
              mobileLabel: 'Kampanje',
              cell: (row) => row.name,
            },
            {
              id: 'status',
              header: 'Status',
              mobileLabel: 'Status',
              cell: (row) => row.status,
            },
            {
              id: 'views',
              header: 'Åpninger',
              mobileLabel: 'Åpninger',
              cell: (row) => String(row.views),
            },
            {
              id: 'clicks',
              header: 'Klikk',
              mobileLabel: 'Klikk',
              cell: (row) => String(row.clicks),
            },
            {
              id: 'updated',
              header: 'Oppdatert',
              mobileLabel: 'Oppdatert',
              cell: (row) => formatScheduledAtNb(row.updatedAt) ?? '—',
            },
          ]}
        />
      )}
    </div>
  );
}