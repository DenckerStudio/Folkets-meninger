'use client';

import { AdminOpsToolPanel } from '@/components/admin/ops-tools/admin-ops-tool-panel';
import type { AdminAnalyticsEmbedToolConfig } from '@/lib/admin/analytics/admin-analytics-embed-tools';

type Props = {
  tools: AdminAnalyticsEmbedToolConfig[];
  selectedId: AdminAnalyticsEmbedToolConfig['id'] | null;
  onSelectId: (id: AdminAnalyticsEmbedToolConfig['id']) => void;
};

export function AdminAnalyticsEmbedPanel({ tools, selectedId, onSelectId }: Props) {
  const configured = tools.filter((tool) => tool.url);
  if (configured.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Ingen innebygde analyseverktøy er konfigurert i miljøet (Rybbit, GlitchTip eller Unlighthouse).
      </p>
    );
  }

  const active = configured.find((tool) => tool.id === selectedId) ?? configured[0]!;

  return (
    <div className="space-y-4">
      {configured.length > 1 ? (
        <div
          className="-mx-1 flex gap-1 overflow-x-auto rounded-xl bg-muted/50 p-1 sm:mx-0"
          role="tablist"
          aria-label="Innebygde analyseverktøy"
        >
          {configured.map((tool) => {
            const selected = tool.id === active.id;
            return (
              <button
                key={tool.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onSelectId(tool.id)}
                className={
                  selected
                    ? 'inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-card px-3 py-2.5 text-sm font-medium text-brand shadow-sm'
                    : 'inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-card/60 hover:text-foreground'
                }
              >
                {tool.label}
              </button>
            );
          })}
        </div>
      ) : null}
      <AdminOpsToolPanel tool={active} />
    </div>
  );
}