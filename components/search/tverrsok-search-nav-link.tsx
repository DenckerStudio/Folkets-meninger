'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Search } from 'lucide-react';
import { routes } from '@/lib/routes';
import { isTverrsokActive } from '@/lib/site-nav-links';
import { cn } from '@/lib/utils';
import { mobileNavLinkCloseHandlers } from '@/lib/site/mobile-nav-link-close';

type TverrsokSearchNavLinkProps = {
  variant?: 'desktop' | 'drawer';
  collapsed?: boolean;
  onNavigate?: () => void;
  className?: string;
};

export function TverrsokSearchNavLink({
  variant = 'desktop',
  collapsed = false,
  onNavigate,
  className,
}: TverrsokSearchNavLinkProps) {
  const pathname = usePathname() ?? '';
  const active = isTverrsokActive(pathname);
  const isDrawer = variant === 'drawer';

  const navigateHandlers = onNavigate ? mobileNavLinkCloseHandlers(onNavigate) : undefined;

  return (
    <Link
      href={routes.tverrsok}
      {...navigateHandlers}
      className={cn(
        'flex min-h-11 items-center gap-3 font-medium transition-colors',
        isDrawer
          ? cn(
              'rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-[0.9375rem]',
              active
                ? 'border-brand/40 bg-brand/10 text-brand'
                : 'text-foreground hover:bg-muted/70',
            )
          : cn(
              'rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm',
              collapsed && 'justify-center px-2',
              active
                ? 'border-brand/40 bg-brand/10 text-brand'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            ),
        className,
      )}
      aria-current={active ? 'page' : undefined}
      aria-label={!isDrawer && collapsed ? 'Søk' : undefined}
    >
      <Search className={cn('shrink-0', isDrawer ? 'h-[1.125rem] w-[1.125rem]' : 'h-4 w-4')} />
      {!collapsed || isDrawer ? (
        <span className="flex flex-1 items-center justify-between gap-2">
          <span>Søk</span>
          {!isDrawer ? (
            <kbd className="hidden rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline">
              ⌘K
            </kbd>
          ) : (
            <kbd className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              ⌘K
            </kbd>
          )}
        </span>
      ) : null}
    </Link>
  );
}