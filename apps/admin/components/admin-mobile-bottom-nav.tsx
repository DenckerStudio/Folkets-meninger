'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  ADMIN_MOBILE_BOTTOM_NAV_ITEMS,
  adminMobileBottomNavIsActive,
} from '@/lib/admin/mobile-bottom-nav';
import { cn } from '@/lib/utils';
import { AdminMoreNavSheet } from '@/admin-components/admin-more-nav-sheet';
import type { AdminCmsSidebarLink } from '@/lib/cms/admin-entry';

type AdminMobileBottomNavProps = {
  navBadgeCounts?: Record<string, number>;
  cmsLink?: AdminCmsSidebarLink | null;
};

export function AdminMobileBottomNav({
  navBadgeCounts = {},
  cmsLink = null,
}: AdminMobileBottomNavProps) {
  const pathname = usePathname() ?? '';
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <>
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-1 shadow-[0_-4px_24px_-8px_rgba(0,0,0,0.12)] backdrop-blur supports-[backdrop-filter]:bg-background/85 md:hidden"
        aria-label="Hovednavigasjon"
        data-testid="admin-mobile-bottom-nav"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-4">
          {ADMIN_MOBILE_BOTTOM_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              !item.opensSheet &&
              adminMobileBottomNavIsActive(pathname, item.href, search ? `?${search}` : '');
            const badgeKey = item.badgeCountKey;
            const badgeCount =
              badgeKey && navBadgeCounts[badgeKey] ? navBadgeCounts[badgeKey]! : 0;

            if (item.opensSheet) {
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setMoreOpen(true)}
                    className={cn(
                      'flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium leading-tight',
                      moreOpen ? 'text-brand' : 'text-muted-foreground',
                    )}
                    aria-expanded={moreOpen}
                    aria-haspopup="dialog"
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden />
                    <span>{item.label}</span>
                  </button>
                </li>
              );
            }

            return (
              <li key={item.id}>
                <Link
                  href={item.href}
                  className={cn(
                    'relative flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium leading-tight',
                    active ? 'text-brand' : 'text-muted-foreground',
                  )}
                  aria-current={active ? 'page' : undefined}
                >
                  <span className="relative">
                    <Icon className="h-5 w-5 shrink-0" aria-hidden />
                    {badgeCount > 0 ? (
                      <span
                        className="absolute -right-2 -top-1.5 min-w-[1.125rem] rounded-full bg-brand px-1 text-center text-[10px] font-bold leading-4 text-white"
                        aria-label={item.badgeCountKey === 'godkjenning_pending' ? `${badgeCount} i innlastet kø` : `${badgeCount} registrerte`}
                        data-testid={
                          item.badgeCountKey === 'godkjenning_pending' ? 'admin-mobile-nav-badge-godkjenning' : undefined
                        }
                      >
                        {badgeCount > 99 ? '99+' : badgeCount}
                      </span>
                    ) : null}
                  </span>
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <AdminMoreNavSheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        navBadgeCounts={navBadgeCounts}
        cmsHref={cmsLink?.href ?? null}
      />
    </>
  );
}