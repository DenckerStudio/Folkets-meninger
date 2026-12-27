'use client';

import { useMemo, useState } from 'react';
import type { AdminAnalyticsEmbedToolConfig } from '@/lib/admin/analytics/admin-analytics-embed-tools';
import type { AdminOpsToolConfig, AdminOpsToolId } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import { AdminOpsToolPanel } from '@/components/admin/ops-tools/admin-ops-tool-panel';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type CombinedTool =
  | { kind: 'analytics'; tool: AdminAnalyticsEmbedToolConfig }
  | { kind: 'ops'; tool: AdminOpsToolConfig };

type Props = {
  analyticsTools: AdminAnalyticsEmbedToolConfig[];
  opsTools: AdminOpsToolConfig[];
  initialAnalyticsId: AdminAnalyticsEmbedToolConfig['id'] | null;
  initialOpsId: AdminOpsToolId | null;
};

function combinedTabId(entry: CombinedTool): string {
  return `${entry.kind}:${entry.tool.id}`;
}

export function AdminStatistikkVerktoyPanel({
  analyticsTools,
  opsTools,
  initialAnalyticsId,
  initialOpsId,
}: Props) {
  const entries = useMemo(() => {
    const list: CombinedTool[] = [];
    for (const tool of analyticsTools) {
      if (tool.url) list.push({ kind: 'analytics', tool });
    }
    for (const tool of opsTools) {
      list.push({ kind: 'ops', tool });
    }
    return list;
  }, [analyticsTools, opsTools]);

  const defaultId = useMemo(() => {
    if (initialOpsId) {
      const match = entries.find((e) => e.kind === 'ops' && e.tool.id === initialOpsId);
      if (match) return combinedTabId(match);
    }
    if (initialAnalyticsId) {
      const match = entries.find((e) => e.kind === 'analytics' && e.tool.id === initialAnalyticsId);
      if (match) return combinedTabId(match);
    }
    const first = entries[0];
    return first ? combinedTabId(first) : null;
  }, [entries, initialAnalyticsId, initialOpsId]);

  const [activeId, setActiveId] = useState<string | null>(defaultId);

  const active = entries.find((entry) => combinedTabId(entry) === activeId) ?? entries[0];

  if (!active || entries.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Ingen innebygde verktøy er konfigurert i miljøet.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {entries.length > 1 ? (
        <div
          className="-mx-1 flex gap-1 overflow-x-auto rounded-xl bg-muted/50 p-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden"
          role="tablist"
          aria-label="Statistikk og driftverktøy"
        >
          {entries.map((entry) => {
            const id = combinedTabId(entry);
            const selected = id === (activeId ?? combinedTabId(active));
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveId(id)}
                className={cn(
                  'inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors sm:min-w-[6.5rem] sm:flex-1',
                  VURDER_FOCUS_RING,
                  selected
                    ? 'bg-card text-brand shadow-sm'
                    : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
                )}
              >
                {entry.tool.label}
              </button>
            );
          })}
        </div>
      ) : null}

      <div role="tabpanel">
        <AdminOpsToolPanel tool={active.tool} />
      </div>
    </div>
  );
}