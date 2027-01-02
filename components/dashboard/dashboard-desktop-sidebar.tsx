'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { PanelLeft, PanelLeftClose } from 'lucide-react';
import DashboardSidebar from '@/components/dashboard/dashboard-sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { usePersistedState } from '@/hooks/use-persisted-state';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import {
  DASHBOARD_DESKTOP_SIDEBAR_EXPANDED_DEFAULT,
  DASHBOARD_DESKTOP_SIDEBAR_STORAGE_KEY,
  dashboardSidebarChromeState,
  isDashboardSidebarExpandedValue,
} from '@/lib/dashboard/desktop-sidebar-preference';
import { isDashboardChromePath } from '@/lib/routes';
import { cn } from '@/lib/utils';

const DESKTOP_SIDEBAR_MIN_PX = 1024;

export const DASHBOARD_DESKTOP_SIDEBAR_NAV_ID = 'dashboard-desktop-sidebar-nav';

const GLASS_SIDEBAR_CLASS =
  'border-border bg-background/95 supports-[backdrop-filter]:bg-background/80 backdrop-blur-lg';

/** Desktop-only dashboard sidenav (lg+), fixed under the site header. */
export function DashboardDesktopSidebar() {
  const pathname = usePathname() ?? '';
  const resolvedNavId = DASHBOARD_DESKTOP_SIDEBAR_NAV_ID;
  const reducedMotion = usePrefersReducedMotion();
  const [showDesktopSidebar, setShowDesktopSidebar] = useState(false);
  const [expanded, setExpanded] = usePersistedState(
    DASHBOARD_DESKTOP_SIDEBAR_STORAGE_KEY,
    DASHBOARD_DESKTOP_SIDEBAR_EXPANDED_DEFAULT,
    isDashboardSidebarExpandedValue,
  );

  useEffect(() => {
    const media = window.matchMedia(`(min-width: ${DESKTOP_SIDEBAR_MIN_PX}px)`);
    const sync = () => setShowDesktopSidebar(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  const syncChromeDataset = useCallback(() => {
    const root = document.documentElement;
    const onDashboard = isDashboardChromePath(pathname);
    const desktop = window.matchMedia(`(min-width: ${DESKTOP_SIDEBAR_MIN_PX}px)`).matches;
    if (!onDashboard || !desktop) {
      root.removeAttribute('data-dashboard-sidebar');
      return;
    }
    root.dataset.dashboardSidebar = dashboardSidebarChromeState(expanded);
  }, [pathname, expanded]);

  useEffect(() => {
    syncChromeDataset();
    const media = window.matchMedia(`(min-width: ${DESKTOP_SIDEBAR_MIN_PX}px)`);
    media.addEventListener('change', syncChromeDataset);
    return () => {
      media.removeEventListener('change', syncChromeDataset);
      if (!media.matches) {
        document.documentElement.removeAttribute('data-dashboard-sidebar');
      }
    };
  }, [syncChromeDataset]);

  const toggle = useCallback(() => {
    setExpanded((prev) => !prev);
  }, [setExpanded]);

  if (!showDesktopSidebar) return null;

  const collapsed = !expanded;
  const widthTransition = reducedMotion
    ? ''
    : 'transition-[width] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)]';

  return (
    <TooltipProvider delay={collapsed ? 200 : 1000}>
      <aside
        className={cn(
          'fixed left-0 z-40 hidden h-[calc(100svh-var(--site-header-height))] w-[var(--dashboard-sidebar-width)] flex-col border-r lg:flex',
          GLASS_SIDEBAR_CLASS,
          widthTransition,
        )}
        style={{ top: 'var(--site-header-height)' }}
        aria-label="Dashbordsidemeny"
      >
        <button
          type="button"
          onClick={toggle}
          className="absolute right-0 top-[4.5rem] z-50 flex min-h-11 min-w-11 -translate-y-1/2 translate-x-1/2 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-md transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          aria-expanded={expanded}
          aria-controls={resolvedNavId}
          aria-label={expanded ? 'Skjul sidemenyetiketter' : 'Vis sidemenyetiketter'}
        >
          {expanded ? (
            <PanelLeftClose className="h-5 w-5 shrink-0" aria-hidden />
          ) : (
            <PanelLeft className="h-5 w-5 shrink-0" aria-hidden />
          )}
        </button>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-2 py-4">
          <DashboardSidebar
            id={resolvedNavId}
            variant="desktop"
            collapsed={collapsed}
          />
        </div>
      </aside>
    </TooltipProvider>
  );
}