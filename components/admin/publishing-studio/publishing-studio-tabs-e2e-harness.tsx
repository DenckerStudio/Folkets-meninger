'use client';

import { useId } from 'react';
import { usePublishingStudioTab } from '@/components/admin/publishing-studio/use-publishing-studio-tab';
import { PublishingStudioTabBar } from '@/components/admin/publishing-studio/publishing-studio-tab-bar';
import {
  PUBLISHING_STUDIO_TAB_LABELS,
  type PublishingStudioTab,
} from '@/lib/admin/publishing-studio/navigation';

type Props = {
  initialTab: PublishingStudioTab;
};

/** Samme faneliste og hook som produksjon, uten eksterne integrasjoner. */
export function PublishingStudioTabsE2eHarness({ initialTab }: Props) {
  const id = useId();
  const [tab, setTab] = usePublishingStudioTab(initialTab);

  return (
    <div className="space-y-4 p-4" lang="nb-NO" data-testid="publiseringsstudio-e2e">
      <h1 className="text-lg font-semibold">Publiseringsstudio (E2E)</h1>
      <PublishingStudioTabBar activeTab={tab} id={id} onSelect={setTab} />
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${tab}`}>
        <p role="status" aria-live="polite" data-testid="active-tab-label">
          Aktiv fane: {PUBLISHING_STUDIO_TAB_LABELS[tab]}
        </p>
      </div>
    </div>
  );
}
