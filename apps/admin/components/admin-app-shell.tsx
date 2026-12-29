'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import {
  AdminCommandMenu,
  type AdminCommandQuickActionFetcher,
  type AdminCommandSearchFetcher,
} from '@/components/admin/admin-command-menu';
import { AppSidebar } from '@/admin-components/app-sidebar';
import { AdminSiteHeader } from '@/admin-components/admin-site-header';
import { AdminMobileBottomNav } from '@/admin-components/admin-mobile-bottom-nav';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import type { AdminCmsSidebarLink } from '@/lib/cms/admin-entry';
import { adminMobileChromeCssVars } from '@/lib/admin/mobile-chrome';
import { AdminInView } from '@/components/admin/animated/in-view';
import { AdminMotionProvider } from '@/components/admin/animated/motion-provider';
import { cn } from '@/lib/utils';

type AdminAppShellProps = {
  children: ReactNode;
  navBadgeCounts?: Record<string, number>;
  cmsLink?: AdminCmsSidebarLink | null;
  trailing?: ReactNode;
  commandSearchFetcher?: AdminCommandSearchFetcher;
  commandQuickActionFetcher?: AdminCommandQuickActionFetcher;
};

/** Skall: shadcn sidebar-07 + dashboard-01 (SidebarProvider, SiteHeader, innholdsområde). */
export function AdminAppShell({
  children,
  navBadgeCounts = {},
  cmsLink = null,
  trailing,
  commandSearchFetcher,
  commandQuickActionFetcher,
}: AdminAppShellProps) {
  return (
    <AdminMotionProvider>
    <TooltipProvider delay={0}>
      <SidebarProvider
        defaultOpen
        style={
          {
            '--sidebar-width': 'calc(var(--spacing) * 72)',
            '--header-height': 'calc(var(--spacing) * 12)',
            ...adminMobileChromeCssVars,
          } as React.CSSProperties
        }
      >
        <AppSidebar variant="inset" navBadgeCounts={navBadgeCounts} cmsLink={cmsLink} />
        <SidebarInset className="min-w-0 bg-background">
          <AdminSiteHeader
            trailing={
              trailing ?? (
                <>
                  <AdminCommandMenu
                    searchFetcher={commandSearchFetcher}
                    quickActionFetcher={commandQuickActionFetcher}
                  />
                </>
              )
            }
          />
          <div className="flex flex-1 flex-col">
            <div className="@container/main flex flex-1 flex-col gap-2">
              <div
                className={cn(
                  'mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6',
                  'max-md:pb-[calc(var(--admin-mobile-bottom-nav-height)+env(safe-area-inset-bottom))] md:pb-6',
                  'text-[0.9375rem] leading-relaxed text-foreground sm:text-base',
                )}
              >
                <AdminInView once viewOptions={{ margin: '-40px 0px -40px 0px' }}>
                  {children}
                </AdminInView>
              </div>
            </div>
          </div>
        </SidebarInset>
        <AdminMobileBottomNav navBadgeCounts={navBadgeCounts} cmsLink={cmsLink} />
      </SidebarProvider>
    </TooltipProvider>
    </AdminMotionProvider>
  );
}

export function AdminBackLink() {
  return (
    <Link
      href={adminHubRoutes.oversikt}
      className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline"
    >
      ← Tilbake til oversikt
    </Link>
  );
}