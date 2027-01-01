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
} from '@/lib/min-side/sections';

type MinSideLayoutProps = {
  children: React.ReactNode;
};

export function MinSideLayout({ children }: MinSideLayoutProps) {
  const pathname = usePathname() ?? '';
  const activeId = resolveMinSideSectionId(pathname);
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
      <ProfileSectionNav label="Min profil" activeId={activeId} items={navItems} />
      <div className="min-w-0" data-fm-political-ui="">
        {children}
      </div>
    </div>
  );
}
