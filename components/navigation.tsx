'use client';

import { usePathname } from 'next/navigation';
import { Header } from '@/components/ui/header-3';
import { LandingHeader } from '@/components/landing-header';
import { DashboardNavProvider } from '@/components/dashboard/dashboard-nav-context';
import { SiteChromeMetrics } from '@/components/layout/site-chrome-metrics';
import { TverrsokKeyboardShortcut } from '@/components/search/tverrsok-keyboard-shortcut';
import { isDashboardPath, isEmbedPath, isMarketingPath, isPublicProfilePath } from '@/lib/routes';

type NavigationProps = {
  children: React.ReactNode;
  marketingFooter?: React.ReactNode;
};

export function Navigation({ children, marketingFooter }: NavigationProps) {
  const pathname = usePathname();
  if (isEmbedPath(pathname)) {
    return <>{children}</>;
  }
  const isMarketing = isMarketingPath(pathname);
  const inDashboard = isDashboardPath(pathname);
  const showAppHeader = inDashboard || isPublicProfilePath(pathname);

  const content = (
    <>
      <TverrsokKeyboardShortcut />
      <SiteChromeMetrics />
      {isMarketing ? (
        <LandingHeader />
      ) : showAppHeader ? (
        <Header />
      ) : null}
      <div>{children}</div>
      {isMarketing ? marketingFooter : null}
    </>
  );

  if (inDashboard) {
    return <DashboardNavProvider>{content}</DashboardNavProvider>;
  }

  return content;
}
