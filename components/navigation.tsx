'use client';

import { usePathname } from 'next/navigation';
import { Header } from '@/components/ui/header-3';
import { LandingHeader } from '@/components/landing-header';
import { DashboardNavProvider } from '@/components/dashboard/dashboard-nav-context';
import { SiteChromeMetrics } from '@/components/layout/site-chrome-metrics';
import { TverrsokKeyboardShortcut } from '@/components/search/tverrsok-keyboard-shortcut';
import {
  isDashboardChromePath,
  isEmbedPath,
  isPublicLandingHeaderPath,
  isPublicProfilePath,
} from '@/lib/routes';

type NavigationProps = {
  children: React.ReactNode;
  marketingFooter?: React.ReactNode;
};

export function Navigation({ children, marketingFooter }: NavigationProps) {
  const pathname = usePathname();
  if (isEmbedPath(pathname)) {
    return <>{children}</>;
  }
  const showLandingHeader = isPublicLandingHeaderPath(pathname);
  const inDashboard = isDashboardChromePath(pathname);
  const showAppHeader = inDashboard || isPublicProfilePath(pathname);

  const content = (
    <>
      {inDashboard ? <TverrsokKeyboardShortcut /> : null}
      <SiteChromeMetrics />
      {showLandingHeader ? (
        <LandingHeader />
      ) : showAppHeader ? (
        <Header />
      ) : null}
      <div>{children}</div>
      {showLandingHeader ? marketingFooter : null}
    </>
  );

  if (inDashboard) {
    return <DashboardNavProvider>{content}</DashboardNavProvider>;
  }

  return content;
}
