'use client';

import type { CSSProperties } from 'react';
import { AppSidebar } from '@/admin-components/app-sidebar';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { adminMobileChromeCssVars } from '@/lib/admin/mobile-chrome';

/**
 * Isolert skall for Playwright: mobil sheet-sidebar alltid montert (uten md-skjuling),
 * så vi kan verifisere at AdminHubNav lukker overlay ved lenkeklikk.
 */
export function AdminSidebarSheetCloseE2eHarness() {
  return (
    <TooltipProvider delay={0}>
      <SidebarProvider
        defaultOpen
        style={
          {
            '--sidebar-width': 'calc(var(--spacing) * 72)',
            '--header-height': 'calc(var(--spacing) * 12)',
            ...adminMobileChromeCssVars,
          } as CSSProperties
        }
      >
        <AppSidebar variant="inset" cmsLink={null} navBadgeCounts={{}} />
        <SidebarInset className="min-w-0 w-full max-w-full bg-background">
          <header className="flex h-(--header-height) min-h-14 shrink-0 items-center border-b border-border px-4">
            <SidebarTrigger className="min-h-11 min-w-11" />
            <p className="ml-2 text-sm font-medium text-muted-foreground">Sheet lukk (E2E)</p>
          </header>
          <div className="px-4 py-6">
            <p className="text-sm text-muted-foreground" data-testid="admin-sidebar-sheet-close-e2e">
              Mobil sidemeny lukkes ved lenkeklikk
            </p>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}