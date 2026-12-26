'use client';

import { usePublishingStudioTab } from '@/components/admin/publishing-studio/use-publishing-studio-tab';
import {
  PUBLISHING_STUDIO_TAB_LABELS,
  type PublishingStudioTab,
} from '@/lib/admin/publishing-studio/navigation';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type Props = {
  initialTab: PublishingStudioTab;
};

/** Minimal faneliste for Playwright — samme hook og knapper som produksjon. */
export function PublishingStudioTabsE2eHarness({ initialTab }: Props) {
  const [tab, setTab] = usePublishingStudioTab(initialTab);

  return (
    <div className="space-y-4 p-4" lang="nb-NO" data-testid="publiseringsstudio-e2e">
      <h1 className="text-lg font-semibold">Publiseringsstudio (E2E)</h1>
      <div
        className="flex flex-wrap gap-1 rounded-xl bg-muted/50 p-1"
        role="tablist"
        aria-label="Publiseringsstudio"
      >
        {(
          Object.entries(PUBLISHING_STUDIO_TAB_LABELS) as Array<[PublishingStudioTab, string]>
        ).map(([id, label]) => {
          const selected = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setTab(id)}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg px-3 py-2.5 text-sm font-medium',
                VURDER_FOCUS_RING,
                selected
                  ? 'bg-card text-brand shadow-sm'
                  : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
      <p role="status" aria-live="polite" data-testid="active-tab-label">
        Aktiv fane: {PUBLISHING_STUDIO_TAB_LABELS[tab]}
      </p>
    </div>
  );
}