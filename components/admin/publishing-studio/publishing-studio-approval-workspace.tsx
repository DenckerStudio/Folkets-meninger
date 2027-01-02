'use client';

import { useId, type ReactNode } from 'react';
import { PublishingStudioTabBar } from './publishing-studio-tab-bar';
import { usePublishingStudioTab } from './use-publishing-studio-tab';

/** Køen beholder sin eksisterende komponent; ingen dupliserte godkjenningshandlinger. */
export function PublishingStudioApprovalWorkspace({ children }: { children: ReactNode }) {
  const id = useId();
  const [, setTab] = usePublishingStudioTab('godkjenning');

  return (
    <div className="min-w-0 space-y-5" data-testid="publiseringsstudio-approval-workspace">
      <PublishingStudioTabBar activeTab="godkjenning" id={id} onSelect={setTab} />
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-godkjenning`} className="min-w-0">
        {children}
      </div>
    </div>
  );
}
