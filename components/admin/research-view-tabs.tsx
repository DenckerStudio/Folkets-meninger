import { ResearchHubNav } from '@/components/admin/motion/research-hub-nav';
import type { ResearchHubTab, ResearchLayoutTab } from '@/lib/admin/research/hub-tab';

export type { ResearchHubTab };

/** @deprecated Bruk ResearchLayoutShell — beholdt for eksisterende importer. */
export function ResearchViewTabs({
  active,
  spikeBadgeActive = false,
  devPreview,
}: {
  active: ResearchLayoutTab;
  spikeBadgeActive?: boolean;
  devPreview?: string;
}) {
  return (
    <ResearchHubNav
      active={active}
      spikeBadgeActive={spikeBadgeActive}
      devPreview={devPreview}
    />
  );
}