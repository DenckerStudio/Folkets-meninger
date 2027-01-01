'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { Settings } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { ProfileSectionNav } from '@/components/min-side/profile-section-nav';
import {
  buildMinSideMainNavItems,
  minSideInnstillingerHref,
  resolveMinSideSectionId,
  type MinSideSectionId,
} from '@/lib/min-side/sections';

type MinSideLayoutProps = {
  children: React.ReactNode;
};

/** Shared presentational profile shell; route resolution stays with the production wrapper. */
export function MinSideLayoutView({ children, activeId, mapHref = (href) => href }: MinSideLayoutProps & {
  activeId: MinSideSectionId;
  mapHref?: (href: string) => string;
}) {
  const navItems = [
    ...buildMinSideMainNavItems(),
    {
      id: 'innstillinger',
      label: 'Innstillinger',
      href: minSideInnstillingerHref(),
      icon: Settings,
    },
  ];

  return (
    <div className="min-w-0 space-y-5 sm:space-y-7">
      <header className="min-w-0">
        <PageHeader
          title="Min profil"
          description="Få oversikt over engasjementet ditt, følg hjertesakene dine og tilpass kontoen."
          descriptionClassName="text-sm leading-relaxed sm:text-base"
        />
      </header>
      <ProfileSectionNav label="Min profil" activeId={activeId} items={navItems.map((item) => ({ ...item, href: mapHref(item.href) }))} />
      <div className="min-w-0" data-fm-political-ui="">
        {children}
      </div>
    </div>
  );
}

export function MinSideLayout({ children }: MinSideLayoutProps) {
  const pathname = usePathname() ?? '';
  return <MinSideLayoutView activeId={resolveMinSideSectionId(pathname)}>{children}</MinSideLayoutView>;
}
