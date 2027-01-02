'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import { adminHubSections, adminNavIsActive } from '@/lib/admin/nav';
import type { AdminCmsSidebarLink } from '@/lib/cms/admin-entry';
import {
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';

type AdminHubNavProps = {
  navBadgeCounts?: Record<string, number>;
  cmsLink?: AdminCmsSidebarLink | null;
};

export function AdminHubNav({ navBadgeCounts = {}, cmsLink = null }: AdminHubNavProps) {
  const pathname = usePathname() ?? '';
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const { isMobile, setOpenMobile } = useSidebar();

  const navLocationRef = useRef<string | null>(null);
  useEffect(() => {
    const locationKey = `${pathname}?${search}`;
    if (navLocationRef.current !== null && navLocationRef.current !== locationKey && isMobile) {
      setOpenMobile(false);
    }
    navLocationRef.current = locationKey;
  }, [isMobile, pathname, search, setOpenMobile]);

  const closeMobileSidebar = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <SidebarContent className="gap-0">
      {adminHubSections.map((section) => (
        <SidebarGroup key={section.id}>
          <SidebarGroupLabel className="text-xs font-medium text-muted-foreground">
            {section.label}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {section.items.map((item) => {
                if (!item.href || item.status !== 'active') return null;
                const Icon = item.icon;
                const active = adminNavIsActive(
                  pathname,
                  item.href,
                  search ? `?${search}` : '',
                );
                const badge =
                  item.badgeCountKey && navBadgeCounts[item.badgeCountKey]
                    ? navBadgeCounts[item.badgeCountKey]
                    : 0;
                return (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      isActive={active}
                      tooltip={item.title}
                      className="min-h-11"
                      render={
                        <Link
                          href={item.href}
                          aria-current={active ? 'page' : undefined}
                          onClick={closeMobileSidebar}
                        />
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                    {badge > 0 ? (
                      <SidebarMenuBadge
                        aria-label={item.badgeCountKey === 'godkjenning_pending' ? `${badge} i innlastet kø` : `${badge} registrerte`}
                        title={item.badgeCountKey === 'godkjenning_pending' ? 'Innlastet kø, ikke full telling' : undefined}
                        className={cn(
                          active
                            ? 'bg-background text-brand ring-1 ring-brand/30'
                            : 'bg-brand text-brand-foreground',
                        )}
                      >
                        {badge > 99 ? '99+' : badge}
                      </SidebarMenuBadge>
                    ) : null}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
      {cmsLink ? (
        <SidebarGroup className="mt-auto border-t border-border pt-2">
          <SidebarGroupLabel className="text-xs font-medium text-muted-foreground">
            Payload CMS
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Åpne i Payload CMS"
                  className="min-h-11 font-medium"
                  render={
                    <Link
                      href={cmsLink.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={closeMobileSidebar}
                      aria-label={
                        cmsLink.external
                          ? 'Åpne i Payload CMS (ekstern lenke)'
                          : 'Åpne i Payload CMS'
                      }
                    />
                  }
                >
                  <ExternalLink className="h-4 w-4 shrink-0 text-brand" aria-hidden />
                  <span>Åpne i Payload CMS</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ) : null}
    </SidebarContent>
  );
}