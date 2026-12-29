'use client';

import { useCallback, useId, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type {
  AdminOpsToolConfig,
  AdminOpsToolId,
} from '@/lib/admin/ops-tools/admin-ops-tools-config';
import { AdminFormbricksPanel } from '@/components/admin/ops-tools/admin-formbricks-panel';
import { AdminOpsToolPanel } from '@/components/admin/ops-tools/admin-ops-tool-panel';
import { AdminHindsightPanel } from '@/components/admin/ops-tools/admin-hindsight-panel';
import { AdminShlinkPanel } from '@/components/admin/ops-tools/admin-shlink-panel';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type AdminOpsToolsTabPanelProps = {
  tools: AdminOpsToolConfig[];
  initialTabId: AdminOpsToolId | null;
  /** Query-nøkkel for valgt fane (standard `verktoy`). */
  queryKey?: string;
  ariaLabel?: string;
  hindsightApiBase?: string;
  hideHindsightHeading?: boolean;
};

export function AdminOpsToolsTabPanel({
  tools,
  initialTabId,
  queryKey = 'verktoy',
  ariaLabel = 'Driftsverktøy',
  hindsightApiBase,
  hideHindsightHeading = false,
}: AdminOpsToolsTabPanelProps) {
  const tablistId = useId();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const resolvedInitial = useMemo(() => {
    const fromUrl = searchParams.get(queryKey)?.trim();
    if (fromUrl && tools.some((tool) => tool.id === fromUrl)) {
      return fromUrl as AdminOpsToolId;
    }
    if (initialTabId && tools.some((tool) => tool.id === initialTabId)) {
      return initialTabId;
    }
    return tools.find((tool) => tool.url)?.id ?? tools[0]?.id ?? null;
  }, [initialTabId, queryKey, searchParams, tools]);

  const [tab, setTab] = useState<AdminOpsToolId | null>(resolvedInitial);

  const activeTool = useMemo(
    () => (tab ? tools.find((tool) => tool.id === tab) : undefined) ?? tools[0],
    [tab, tools],
  );

  const selectTab = useCallback(
    (nextId: AdminOpsToolId) => {
      setTab(nextId);
      const params = new URLSearchParams(searchParams.toString());
      params.set(queryKey, nextId);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, queryKey, router, searchParams],
  );

  if (!activeTool) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Ingen verktøy er konfigurert i miljøet for denne siden.
      </p>
    );
  }

  return (
    <div className="min-w-0 max-w-full space-y-4 overflow-x-clip">
      {tools.length > 1 ? (
        <div
          className="-mx-1 flex gap-1 overflow-x-auto rounded-xl bg-muted/50 p-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden"
          role="tablist"
          aria-label={ariaLabel}
        >
          {tools.map((item) => {
            const selected = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                id={`${tablistId}-${item.id}`}
                role="tab"
                aria-selected={selected}
                aria-controls={`${tablistId}-${item.id}-panel`}
                onClick={() => selectTab(item.id)}
                className={cn(
                  'inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors sm:min-w-[6.5rem] sm:flex-1',
                  VURDER_FOCUS_RING,
                  selected
                    ? 'bg-card text-brand shadow-sm'
                    : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      ) : null}

      <section
        id={`${tablistId}-${activeTool.id}-panel`}
        role="tabpanel"
        aria-labelledby={`${tablistId}-${activeTool.id}`}
      >
        {activeTool.panelKind === 'formbricks' ? (
          <AdminFormbricksPanel tool={activeTool} />
        ) : activeTool.panelKind === 'shlink' ? (
          <AdminShlinkPanel tool={activeTool} />
        ) : activeTool.panelKind === 'hindsight' ? (
          <AdminHindsightPanel
            tool={activeTool}
            apiBase={hindsightApiBase}
            hideHeading={hideHindsightHeading}
          />
        ) : (
          <AdminOpsToolPanel tool={activeTool} />
        )}
      </section>
    </div>
  );
}