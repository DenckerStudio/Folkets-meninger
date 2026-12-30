'use client';

import { Suspense, useCallback, useId, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { AdminOpsToolId } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import { loadAdminOpsToolsForPlacement } from '@/lib/admin/ops-tools/placements';
import { AdminShlinkPanel } from '@/components/admin/ops-tools/admin-shlink-panel';
import { ListmonkNativePanel } from '@/components/admin/publishing-studio/listmonk-native-panel';
import { PostizNativePanel } from '@/components/admin/publishing-studio/postiz-native-panel';
import type { PublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';
import { readOpsToolTabParam } from '@/components/admin/ops-tools/admin-placement-ops-tools-section';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { StudioMobileCollapsible } from '@/components/admin/publishing-studio/studio-mobile-collapsible';
import { cn } from '@/lib/utils';

type Props = {
  capabilities: PublishingStudioCapabilities;
  initialTabId?: AdminOpsToolId | null;
};

const PUBLISHING_TOOL_IDS: AdminOpsToolId[] = ['kortlenker', 'sosiale-medier', 'nyhetsbrev'];

function PublishingOpsToolsBody({
  capabilities,
  initialTabId = null,
}: Props) {
  const tablistId = useId();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tools = useMemo(
    () =>
      loadAdminOpsToolsForPlacement('publisering').filter((tool) =>
        PUBLISHING_TOOL_IDS.includes(tool.id),
      ),
    [],
  );

  const resolvedInitial = useMemo(() => {
    const fromUrl = searchParams.get('verktoy')?.trim();
    if (fromUrl && tools.some((tool) => tool.id === fromUrl)) {
      return fromUrl as AdminOpsToolId;
    }
    if (initialTabId && tools.some((tool) => tool.id === initialTabId)) {
      return initialTabId;
    }
    return tools[0]?.id ?? null;
  }, [initialTabId, searchParams, tools]);

  const [tab, setTab] = useState<AdminOpsToolId | null>(resolvedInitial);
  const activeId = tab ?? resolvedInitial ?? tools[0]?.id ?? null;
  const activeTool = tools.find((tool) => tool.id === activeId) ?? tools[0];

  const selectTab = useCallback(
    (nextId: AdminOpsToolId) => {
      setTab(nextId);
      const params = new URLSearchParams(searchParams.toString());
      params.set('verktoy', nextId);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  if (!activeTool) {
    return (
      <p className="text-sm text-muted-foreground">
        Ingen publiseringsverktøy er konfigurert i miljøet.
      </p>
    );
  }

  return (
    <div className="min-w-0 space-y-4 overflow-x-clip">
      <div
        className="-mx-1 flex gap-1 overflow-x-auto rounded-xl bg-muted/50 p-1 sm:mx-0"
        role="tablist"
        aria-label="Publiseringsverktøy"
      >
        {tools.map((item) => {
          const selected = activeTool.id === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => selectTab(item.id)}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg px-3 py-2.5 text-sm font-medium',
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

      <section role="tabpanel" aria-labelledby={`${tablistId}-${activeTool.id}`}>
        {activeTool.id === 'kortlenker' ? (
          <AdminShlinkPanel tool={activeTool} />
        ) : activeTool.id === 'sosiale-medier' ? (
          <PostizNativePanel capabilities={capabilities} />
        ) : (
          <ListmonkNativePanel capabilities={capabilities} />
        )}
      </section>
    </div>
  );
}

export function PublishingOpsToolsSection({
  capabilities,
  initialTabId = null,
  searchParams,
}: Props & { searchParams: Record<string, string | string[] | undefined> }) {
  const resolvedInitial = initialTabId ?? readOpsToolTabParam('publisering', searchParams, 'verktoy');

  return (
    <section className="space-y-3 border-t border-border pt-8" aria-labelledby="publishing-ops-tools">
      <div className="hidden lg:block">
        <h2 id="publishing-ops-tools" className="text-lg font-semibold text-foreground">
          Publiseringsverktøy
        </h2>
        <p className="text-sm text-muted-foreground">
          Shlink, Postiz og Listmonk uten iframe — status, kø og kortlenker på mobilvennlig vis.
        </p>
      </div>
      <StudioMobileCollapsible
        title="Publiseringsverktøy"
        defaultOpen={false}
        testId="publishing-ops-tools-collapsible"
        className="lg:border-0 lg:bg-transparent lg:p-0"
      >
        <Suspense fallback={<p className="text-sm text-muted-foreground">Laster verktøy …</p>}>
          <PublishingOpsToolsBody capabilities={capabilities} initialTabId={resolvedInitial} />
        </Suspense>
      </StudioMobileCollapsible>
    </section>
  );
}