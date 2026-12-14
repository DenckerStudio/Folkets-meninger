'use client';

import Link from 'next/link';
import { AdminCommandMenu } from '@/components/admin/admin-command-menu';
import { AdminHubSidebar } from '@/components/admin/admin-hub-sidebar';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { cn } from '@/lib/utils';

type AdminShellProps = {
  children: React.ReactNode;
  navBadgeCounts?: Record<string, number>;
};

export function AdminShell({ children, navBadgeCounts = {} }: AdminShellProps) {
  return (
    <TooltipProvider delay={0}>
      <SidebarProvider defaultOpen>
        <AdminHubSidebar navBadgeCounts={navBadgeCounts} />
        <SidebarInset className="min-w-0 bg-background">
          <header className="sticky top-0 z-10 flex min-h-14 items-center gap-3 border-b border-border bg-background/95 px-4 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/80">
            <SidebarTrigger className="min-h-11 min-w-11" />
            <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground sm:text-base">
              Admin-hub
            </p>
            <AdminCommandMenu />
          </header>
          <div className={cn('mx-auto w-full max-w-6xl px-4 py-6 sm:px-6')}>
            <div className="space-y-6 text-[0.9375rem] leading-relaxed text-foreground sm:text-base">
              {children}
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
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