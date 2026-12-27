'use client';

import { ExternalLink } from 'lucide-react';
import { AdminIframeEmbed } from '@/components/admin/admin-iframe-embed';
import { cn } from '@/lib/utils';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';

type UmamiEmbedPanelProps = {
  shareUrl: string | null;
  adminUrl: string | null;
};

function normalizedHref(value: string | null): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.href;
  } catch {
    return null;
  }
}

export function UmamiEmbedPanel({ shareUrl, adminUrl }: UmamiEmbedPanelProps) {
  const embedHref = normalizedHref(shareUrl);
  const adminHref = normalizedHref(adminUrl);

  if (!embedHref) {
    return (
      <div className="space-y-4 rounded-xl border border-dashed border-border bg-muted/20 p-6">
        <h2 className="text-sm font-semibold text-foreground">Umami-dashboard</h2>
        <p className="text-sm text-muted-foreground">
          Delingslenke for innebygd visning mangler. Sett miljøvariabelen{' '}
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">UMAMI_SHARE_URL</code>{' '}
          på serveren for å vise Umami her bak admin-innlogging.
        </p>
        {adminHref ? (
          <a
            href={adminHref}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted/50',
              VURDER_FOCUS_RING,
            )}
          >
            <ExternalLink className="h-4 w-4" aria-hidden />
            Åpne i ny fane
            <span className="sr-only"> (Umami-admin)</span>
          </a>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex min-h-[min(70vh,48rem)] flex-col gap-3">
      <div className="hidden flex-wrap items-center justify-between gap-3 md:flex">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Umami-dashboard</h2>
          <p className="text-xs text-muted-foreground">
            Innebygd delingsvisning — kun synlig for innloggede admin-brukere.
          </p>
        </div>
        {adminHref ? (
          <a
            href={adminHref}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted/50',
              VURDER_FOCUS_RING,
            )}
          >
            <ExternalLink className="h-4 w-4" aria-hidden />
            Åpne i ny fane
          </a>
        ) : null}
      </div>
      <AdminIframeEmbed
        title="Umami trafikkanalyse"
        src={embedHref}
        openInNewTabLabel="Åpne Umami"
        loadingMessage="Laster Umami …"
        desktopNotice={
          <p className="text-sm text-muted-foreground">
            For best ytelse på mobil åpner du Umami i full skjerm i stedet for innebygd visning.
          </p>
        }
      />
    </div>
  );
}