import { Suspense } from 'react';
import type { AdminOpsToolId } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import {
  loadAdminOpsToolsForPlacement,
  type AdminOpsToolPlacement,
} from '@/lib/admin/ops-tools/placements';
import { AdminOpsToolsTabPanel } from '@/components/admin/ops-tools/admin-ops-tools-tab-panel';

type Props = {
  placement: AdminOpsToolPlacement;
  title: string;
  description?: string;
  initialTabId?: AdminOpsToolId | null;
  queryKey?: string;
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
}: Props) {
  const tools = loadAdminOpsToolsForPlacement(placement);
  if (tools.length === 0) {
    return null;
  }

  const resolvedInitial = initialTabId ?? tools[0]?.id ?? null;

  return (
    <section className="space-y-3 border-t border-border pt-8" aria-labelledby={`ops-${placement}`}>
      <div>
        <h2 id={`ops-${placement}`} className="text-lg font-semibold text-foreground">
          {title}
        </h2>
        {description ? (
          <p className="text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      <Suspense
        fallback={<p className="text-sm text-muted-foreground">Laster verktøy …</p>}
      >
        <AdminOpsToolsTabPanel
          tools={tools}
          initialTabId={resolvedInitial}
          queryKey={queryKey}
          ariaLabel={title}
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