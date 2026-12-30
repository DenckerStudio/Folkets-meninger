'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMemo } from 'react';
import { Lock } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useGuestNavVisibility } from '@/components/guest-nav-visibility-provider';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { isHrefHiddenForGuest } from '@/lib/public-pages/guest-nav-visibility';
import { KontaktOssSidebarButton } from '@/components/contact/kontakt-oss-sidebar-button';
import { TverrsokSearchNavLink } from '@/components/search/tverrsok-search-nav-link';
import { dataTourIdForNavHref } from '@/lib/onboarding/nav-tour-ids';
import { dashboardSidebarNavItems, type SiteNavLinkItem } from '@/lib/site-nav-links';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

type DashboardSidebarProps = {
  id?: string;
  variant?: 'desktop' | 'drawer';
  collapsed?: boolean;
  onNavigate?: () => void;
};

export default function DashboardSidebar({
  id,
  variant = 'desktop',
  collapsed = false,
  onNavigate,
}: DashboardSidebarProps) {
  const pathname = usePathname() ?? '';
  const { user } = useAuth();
  const { hiddenHrefs } = useGuestNavVisibility();
  const isLoggedIn = Boolean(user);
  const isDrawer = variant === 'drawer';
  const navItems = useMemo(() => {
    return dashboardSidebarNavItems.filter(
      (item) => !isHrefHiddenForGuest(item.href, hiddenHrefs, isLoggedIn),
    ) satisfies SiteNavLinkItem[];
  }, [hiddenHrefs, isLoggedIn]);

  const renderLink = (item: SiteNavLinkItem) => {
    const active = item.isActive?.(pathname) ?? false;
    const Icon = item.icon;
    const linkClassName = cn(
      'flex min-h-11 items-center gap-3 font-medium transition-colors',
      isDrawer
        ? cn(
            'rounded-lg border-l-[3px] px-3 py-2.5 text-[0.9375rem]',
            active
              ? 'border-brand bg-brand/10 text-brand'
              : 'border-transparent text-foreground/85 hover:bg-muted/70 hover:text-foreground',
          )
        : cn(
            'rounded-lg px-3 py-2 text-sm',
            collapsed && 'justify-center px-2',
            active
              ? 'bg-brand/10 text-brand'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          ),
    );

    const link = (
      <Link
        href={item.href}
        onClick={onNavigate}
        data-tour={dataTourIdForNavHref(item.href)}
        className={linkClassName}
        aria-current={active ? 'page' : undefined}
        aria-label={!isDrawer && collapsed ? item.title : undefined}
      >
        <Icon className={cn('shrink-0', isDrawer ? 'h-[1.125rem] w-[1.125rem]' : 'h-4 w-4')} />
        {!collapsed || isDrawer ? <span className="flex-1">{item.title}</span> : null}
        {!collapsed && !user && item.loginRequired ? (
          <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
        ) : null}
      </Link>
    );

    if (!isDrawer && collapsed) {
      return (
        <Tooltip>
          <TooltipTrigger render={link} />
          <TooltipContent side="right" sideOffset={8}>
            {item.title}
          </TooltipContent>
        </Tooltip>
      );
    }

    return link;
  };

  const withoutTverrsok = navItems.filter((item) => item.href !== routes.tverrsok);

  const searchLink = (
    <TverrsokSearchNavLink
      variant={isDrawer ? 'drawer' : 'desktop'}
      collapsed={!isDrawer && collapsed}
      onNavigate={onNavigate}
    />
  );

  const searchNode =
    !isDrawer && collapsed ? (
      <Tooltip>
        <TooltipTrigger render={searchLink} />
        <TooltipContent side="right" sideOffset={8}>
          Søk (⌘K)
        </TooltipContent>
      </Tooltip>
    ) : (
      searchLink
    );

  const kontaktNode = (
    <KontaktOssSidebarButton
      variant={isDrawer ? 'drawer' : 'desktop'}
      collapsed={!isDrawer && collapsed}
      onNavigate={onNavigate}
    />
  );

  if (isDrawer) {
    return (
      <nav className="space-y-2" aria-label="Dashbordmeny">
        {searchNode}
        <div className="space-y-0.5">
          {withoutTverrsok.map((item) => (
            <div key={item.href}>{renderLink(item)}</div>
          ))}
        </div>
        <div className="border-t border-border pt-2">{kontaktNode}</div>
      </nav>
    );
  }

  return (
    <nav id={id} className="space-y-2" aria-label="Dashbordmeny">
      {searchNode}
      <div className="space-y-1">
        {withoutTverrsok.map((item) => (
          <div key={item.href}>{renderLink(item)}</div>
        ))}
      </div>
      <div className="border-t border-border pt-2">{kontaktNode}</div>
    </nav>
  );
}