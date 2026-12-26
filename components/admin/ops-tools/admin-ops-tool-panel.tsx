'use client';

import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type { AdminOpsToolConfig } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import { cn } from '@/lib/utils';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';

/** Felles felt for iframe-innbygging (drift eller statistikk). */
export type AdminIframeEmbedTool = {
  label: string;
  toolName: string;
  description: string;
  envVar: string;
  url: string | null;
};

type AdminOpsToolPanelProps = {
  tool: AdminOpsToolConfig | AdminIframeEmbedTool;
};

export function AdminOpsToolPanel({ tool }: AdminOpsToolPanelProps) {
  const embedHref = tool.url;
  const [iframeState, setIframeState] = useState<'loading' | 'ready' | 'error'>(
    embedHref ? 'loading' : 'error',
  );

  if (!embedHref) {
    return (
      <div className="space-y-4 rounded-xl border border-dashed border-border bg-muted/20 p-6">
        <h2 className="text-sm font-semibold text-foreground">
          {tool.label} ({tool.toolName})
        </h2>
        <p className="text-sm text-muted-foreground">
          Verktøyet er ikke konfigurert ennå. Sett miljøvariabelen{' '}
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">{tool.envVar}</code>{' '}
          på serveren for å vise {tool.toolName} her bak admin-innlogging.
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-[min(70vh,48rem)] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            {tool.label} ({tool.toolName})
          </h2>
          <p className="text-sm text-muted-foreground">{tool.description}</p>
          <p className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-foreground">
            Dette verktøyet ligger bak Cloudflare Access. Innloggingssiden kan ikke vises i iframe —
            logg inn via «Åpne i ny fane», og last deretter admin-siden på nytt for å oppdatere rammen.
          </p>
        </div>
        <a
          href={embedHref}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted/50',
            VURDER_FOCUS_RING,
          )}
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
          Åpne i ny fane
          <span className="sr-only"> ({tool.toolName})</span>
        </a>
      </div>
      <div className="relative min-h-[min(60vh,40rem)] flex-1 overflow-hidden rounded-xl border border-border bg-card">
        {iframeState === 'loading' ? (
          <p
            className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground"
            role="status"
          >
            Laster {tool.toolName} …
          </p>
        ) : null}
        {iframeState === 'error' ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-sm text-destructive" role="alert">
              Kunne ikke laste innebygd visning.
            </p>
            <a
              href={embedHref}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                'inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground hover:bg-brand/90',
                VURDER_FOCUS_RING,
              )}
            >
              Åpne i ny fane
            </a>
          </div>
        ) : null}
        <iframe
          title={`${tool.label} — ${tool.toolName}`}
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