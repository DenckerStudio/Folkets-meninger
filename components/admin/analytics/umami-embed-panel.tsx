'use client';

import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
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
  const [iframeState, setIframeState] = useState<'loading' | 'ready' | 'error'>(
    embedHref ? 'loading' : 'error',
  );

  if (!embedHref) {
    return (
      <div className="space-y-4 rounded-xl border border-dashed border-border bg-muted/20 p-6">
        <h2 className="text-sm font-semibold text-foreground">Umami-dashboard</h2>
        <p className="text-sm text-muted-foreground">
          Delingslenke for innebygd visning er ikke satt opp ennå. Sett miljøvariabelen{' '}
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
      <div className="flex flex-wrap items-center justify-between gap-3">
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
      <div className="relative min-h-[min(60vh,40rem)] flex-1 overflow-hidden rounded-xl border border-border bg-card">
        {iframeState === 'loading' ? (
          <p
            className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground"
            role="status"
          >
            Laster Umami …
          </p>
        ) : null}
        {iframeState === 'error' ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-sm text-destructive" role="alert">
              Kunne ikke laste innebygd visning.
            </p>
            {adminHref ? (
              <a
                href={adminHref}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  'inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground hover:bg-brand/90',
                  VURDER_FOCUS_RING,
                )}
              >
                Åpne i ny fane
              </a>
            ) : null}
          </div>
        ) : null}
        <iframe
          title="Umami trafikkanalyse"
          src={embedHref}
          className={cn(
            'h-full min-h-[min(60vh,40rem)] w-full border-0',
            iframeState === 'ready' ? 'opacity-100' : 'opacity-0',
          )}
          loading="lazy"
          onLoad={() => setIframeState('ready')}
          onError={() => setIframeState('error')}
        />
      </div>
    </div>
  );
}