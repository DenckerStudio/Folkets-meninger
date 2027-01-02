'use client';

import { useId, type ReactNode } from 'react';
import { PublishingStudioTabBar } from './publishing-studio-tab-bar';
import { usePublishingStudioTab } from './use-publishing-studio-tab';

/** Køen beholder sin eksisterende komponent; ingen dupliserte godkjenningshandlinger. */
export function PublishingStudioApprovalWorkspace({ children, activeTab = 'godkjenning' }: { children: ReactNode; activeTab?: 'godkjenning' | 'blogg' }) {
  const id = useId();
  const [, setTab] = usePublishingStudioTab(activeTab);

  return (
    <div className="min-w-0 space-y-5" data-testid="publiseringsstudio-approval-workspace">
      <PublishingStudioTabBar activeTab={activeTab} id={id} onSelect={setTab} />
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${activeTab}`} className="min-w-0">
        {children}
      </div>
    </div>
  );
}
