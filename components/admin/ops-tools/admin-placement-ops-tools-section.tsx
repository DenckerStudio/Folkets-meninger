import { Suspense } from 'react';
import type { AdminOpsToolId } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import {
  loadAdminOpsToolsForPlacement,
  type AdminOpsToolPlacement,
} from '@/lib/admin/ops-tools/placements';
import { AdminOpsToolsTabPanel } from '@/components/admin/ops-tools/admin-ops-tools-tab-panel';
import { cn } from '@/lib/utils';

type Props = {
  placement: AdminOpsToolPlacement;
  title: string;
  description?: string;
  initialTabId?: AdminOpsToolId | null;
  queryKey?: string;
  /** When true, omit section title (e.g. inside Research layout shell). */
  hideSectionHeader?: boolean;
  hindsightApiBase?: string;
};

function resolveInitialTab(
  tabParam: string | null,
  tools: ReturnType<typeof loadAdminOpsToolsForPlacement>,
): AdminOpsToolId | null {
  const ids = new Set(tools.map((tool) => tool.id));
  if (tabParam && ids.has(tabParam as AdminOpsToolId)) {
    return tabParam as AdminOpsToolId;
  }
  return tools.find((tool) => tool.url)?.id ?? tools[0]?.id ?? null;
}

export function AdminPlacementOpsToolsSection({
  placement,
  title,
  description,
  initialTabId = null,
  queryKey = 'verktoy',
  hideSectionHeader = false,
  hindsightApiBase,
}: Props) {
  const tools = loadAdminOpsToolsForPlacement(placement);
  if (tools.length === 0) {
    return null;
  }

  const resolvedInitial = initialTabId ?? tools[0]?.id ?? null;

  return (
    <section
      className={cn('space-y-3', !hideSectionHeader && 'border-t border-border pt-8')}
      aria-labelledby={hideSectionHeader ? undefined : `ops-${placement}`}
    >
      {hideSectionHeader ? null : (
        <div>
          <h2 id={`ops-${placement}`} className="text-lg font-semibold text-foreground">
            {title}
          </h2>
          {description ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
      )}
      <Suspense
        fallback={<p className="text-sm text-muted-foreground">Laster verktøy …</p>}
      >
        <AdminOpsToolsTabPanel
          tools={tools}
          initialTabId={resolvedInitial}
          queryKey={queryKey}
          ariaLabel={title}
          hindsightApiBase={hindsightApiBase}
          hideHindsightHeading={hideSectionHeader}
        />
      </Suspense>
    </section>
  );
}

export function readOpsToolTabParam(
  placement: AdminOpsToolPlacement,
  searchParams: Record<string, string | string[] | undefined>,
  key = 'verktoy',
): AdminOpsToolId | null {
  const tools = loadAdminOpsToolsForPlacement(placement);
  const raw = searchParams[key];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return resolveInitialTab(value?.trim() || null, tools);
}