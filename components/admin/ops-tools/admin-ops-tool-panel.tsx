'use client';

import type { AdminOpsToolConfig } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import { AdminIframeEmbed } from '@/components/admin/admin-iframe-embed';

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
      <div>
        <h2 className="text-sm font-semibold text-foreground">
          {tool.label} ({tool.toolName})
        </h2>
        <p className="text-sm text-muted-foreground">{tool.description}</p>
      </div>
      <AdminIframeEmbed
        title={`${tool.label} — ${tool.toolName}`}
        src={embedHref}
        openInNewTabLabel={`Åpne ${tool.toolName}`}
        loadingMessage={`Laster ${tool.toolName} …`}
        desktopNotice={
          <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-foreground">
            Dette verktøyet ligger bak Cloudflare Access. Innloggingssiden kan ikke vises i iframe —
            logg inn via «Åpne i ny fane», og last deretter admin-siden på nytt for å oppdatere rammen.
          </p>
        }
      />
    </div>
  );
}