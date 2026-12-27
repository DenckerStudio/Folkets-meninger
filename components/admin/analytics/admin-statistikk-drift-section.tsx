'use client';

import { useMemo } from 'react';
import { ExternalLink } from 'lucide-react';
import { AdminN8nDriftStrip } from '@/components/admin/system-health/admin-n8n-drift-strip';
import type {
  AdminAnalyticsEmbedToolConfig,
  AdminAnalyticsEmbedToolId,
} from '@/lib/admin/analytics/admin-analytics-embed-tools';
import type { AdminOpsToolConfig, AdminOpsToolId } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import { ADMIN_STATISTIKK_DRIFT_SECTION_ID } from '@/lib/admin/analytics/statistikk-tabs';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type DriftLink = {
  id: string;
  label: string;
  href: string;
  description?: string;
};

type Props = {
  analyticsEmbedTools: AdminAnalyticsEmbedToolConfig[];
  opsEmbedTools: AdminOpsToolConfig[];
  initialAnalyticsEmbedTabId: AdminAnalyticsEmbedToolId | null;
  initialOpsEmbedTabId: AdminOpsToolId | null;
  defaultOpen?: boolean;
};

function highlightId(
  analyticsEmbedTools: AdminAnalyticsEmbedToolConfig[],
  opsEmbedTools: AdminOpsToolConfig[],
  initialAnalyticsEmbedTabId: AdminAnalyticsEmbedToolId | null,
  initialOpsEmbedTabId: AdminOpsToolId | null,
): string | null {
  if (initialOpsEmbedTabId) return `ops:${initialOpsEmbedTabId}`;
  if (initialAnalyticsEmbedTabId) return `analytics:${initialAnalyticsEmbedTabId}`;
  const firstOps = opsEmbedTools[0];
  if (firstOps?.url) return `ops:${firstOps.id}`;
  const firstAnalytics = analyticsEmbedTools.find((tool) => tool.url);
  return firstAnalytics ? `analytics:${firstAnalytics.id}` : null;
}

export function AdminStatistikkDriftSection({
  analyticsEmbedTools,
  opsEmbedTools,
  initialAnalyticsEmbedTabId,
  initialOpsEmbedTabId,
  defaultOpen = false,
}: Props) {
  const links = useMemo(() => {
    const list: DriftLink[] = [];
    for (const tool of analyticsEmbedTools) {
      if (!tool.url) continue;
      list.push({
        id: `analytics:${tool.id}`,
        label: tool.label,
        href: tool.url,
        description: 'Analyseverktøy',
      });
    }
    for (const tool of opsEmbedTools) {
      if (!tool.url) continue;
      list.push({
        id: `ops:${tool.id}`,
        label: tool.label,
        href: tool.url,
        description: 'Drift',
      });
    }
    return list;
  }, [analyticsEmbedTools, opsEmbedTools]);

  const highlight = highlightId(
    analyticsEmbedTools,
    opsEmbedTools,
    initialAnalyticsEmbedTabId,
    initialOpsEmbedTabId,
  );

  const headingId = `${ADMIN_STATISTIKK_DRIFT_SECTION_ID}-heading`;

  return (
    <section
      id={ADMIN_STATISTIKK_DRIFT_SECTION_ID}
      aria-labelledby={headingId}
      className="scroll-mt-24 space-y-4 rounded-xl border border-dashed border-border bg-muted/10 p-4 sm:p-6"
    >
      <details
        className="group rounded-xl border border-border bg-card/60 p-4 shadow-sm open:bg-card"
        open={defaultOpen || undefined}
      >
        <summary
          className={cn(
            'cursor-pointer list-none text-base font-semibold text-foreground marker:content-none [&::-webkit-details-marker]:hidden',
            VURDER_FOCUS_RING,
          )}
        >
          <span id={headingId}>Drift og eksterne verktøy</span>
          <span className="mt-1 block text-sm font-normal text-muted-foreground">
            Åpne Uptime Kuma, Beszel, Dozzle, Rybbit, GlitchTip og andre tjenester i ny fane — uten
            iframes på denne siden.
          </span>
        </summary>
        <DriftLinksList links={links} highlightId={highlight} />
      </details>
      <AdminN8nDriftStrip />
    </section>
  );
}

function DriftLinksList({
  links,
  highlightId,
}: {
  links: DriftLink[];
  highlightId: string | null;
}) {
  if (links.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Ingen drift- eller analyse-URL-er er konfigurert i miljøet.
      </p>
    );
  }

  return (
    <ul className="mt-3 space-y-2">
      {links.map((link) => {
        const emphasized = link.id === highlightId;
        return (
          <li key={link.id}>
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                'flex min-h-11 items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors',
                VURDER_FOCUS_RING,
                emphasized
                  ? 'border-brand/40 bg-brand/5 text-foreground'
                  : 'border-border bg-card text-foreground hover:bg-muted/40',
              )}
            >
              <span className="min-w-0 truncate">{link.label}</span>
              <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="sr-only"> (åpnes i ny fane)</span>
            </a>
            {link.description ? (
              <p className="mt-1 px-1 text-xs text-muted-foreground">{link.description}</p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}