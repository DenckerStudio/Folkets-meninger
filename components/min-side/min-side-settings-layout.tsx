import type { ReactNode } from 'react';
import { PageHeader } from '@/components/page-header';
import { ProfileSectionNav } from '@/components/min-side/profile-section-nav';
import { visibleMinSideSettingsSections, minSideSettingsHref, type MinSideSettingsSectionId } from '@/lib/min-side/settings';

/** Same settings layout and navigation for every settings section. Authentication lives in its caller. */
export function MinSideSettingsLayout({ activeSection, children, mapHref = (href) => href }: {
  activeSection: MinSideSettingsSectionId;
  children: ReactNode;
  mapHref?: (href: string) => string;
}) {
  return (
    <div className="space-y-6">
      <PageHeader as="h2" title="Innstillinger" description="Preferanser, varsler og personvern på ett sted." tourMobileId="profil" />
      <ProfileSectionNav label="Innstillingsseksjoner" activeId={activeSection}
        items={visibleMinSideSettingsSections().map((section) => ({ ...section, href: mapHref(minSideSettingsHref(section.id)) }))} />
      <div className="space-y-6">{children}</div>
    </div>
  );
}
