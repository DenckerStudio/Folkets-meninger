import { Suspense } from 'react';
import { ChatHost } from '@/components/chat/chat-host';
import { ChatOverlayProvider } from '@/components/chat/chat-overlay-context';
import { DashboardDesktopSidebar } from '@/components/dashboard/dashboard-desktop-sidebar';
import { DashboardShellFrame } from '@/components/dashboard/dashboard-shell-frame';
import { ProductTourHost } from '@/components/onboarding/product-tour-host';
import { cn } from '@/lib/utils';

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShellFrame>
    <ChatOverlayProvider>
      <DashboardDesktopSidebar />
      <div
        className={cn(
          'max-w-[1280px] mx-auto -mx-4 sm:-mx-6 px-4 sm:px-6 py-2 lg:mx-0 lg:max-w-none lg:py-0',
          'lg:pl-[var(--dashboard-sidebar-width)] motion-reduce:lg:transition-none lg:transition-[padding-left] lg:duration-200 lg:ease-[cubic-bezier(0.32,0.72,0,1)]',
        )}
      >
        <div className="min-w-0 overflow-x-clip lg:px-6 lg:py-4 xl:pr-[5.75rem] xl:pb-3">
          <div className="mx-auto w-full min-w-0 max-w-[1280px]">{children}</div>
        </div>
      </div>
      <Suspense fallback={null}>
        <ChatHost />
      </Suspense>
      <Suspense fallback={null}>
        <ProductTourHost />
      </Suspense>
    </ChatOverlayProvider>
    </DashboardShellFrame>
  );
}