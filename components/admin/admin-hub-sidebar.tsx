'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ExternalLink, Shield } from 'lucide-react';
import {
  adminHubExternalNavItem,
  adminHubSections,
  adminNavIsActive,
  type AdminNavItem,
} from '@/lib/admin/nav';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';

function externalAriaLabel(item: AdminNavItem): string {
  return item.externalAriaLabel ?? `${item.title} (åpnes i ny fane)`;
}

type AdminHubSidebarProps = {
  navBadgeCounts?: Record<string, number>;
};

export function AdminHubSidebar({ navBadgeCounts = {} }: AdminHubSidebarProps) {
  const pathname = usePathname() ?? '';
  const OppgaverIcon = adminHubExternalNavItem.icon;
  const homeHref = adminHubSections[0]?.items[0]?.href ?? '/dashboard/admin';

  return (
    <Sidebar collapsible="icon" className="border-r border-border">
      <SidebarHeader className="border-b border-border px-3 py-3">
        <Link
          href={homeHref}
          className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-foreground hover:bg-muted/60"
        >
          <Shield className="h-5 w-5 shrink-0 text-brand" aria-hidden />
          <span className="text-base font-semibold tracking-tight group-data-[collapsible=icon]:hidden">
            Admin
          </span>
        </Link>
      </SidebarHeader>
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
                  const active = adminNavIsActive(pathname, item.href);
                  const badge =
                    item.badgeCountKey && navBadgeCounts[item.badgeCountKey]
                      ? navBadgeCounts[item.badgeCountKey]
                      : 0;
                  return (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        isActive={active}
                        tooltip={item.title}
                        render={<Link href={item.href} aria-current={active ? 'page' : undefined} />}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden />
                        <span>{item.title}</span>
                      </SidebarMenuButton>
                      {badge > 0 ? (
                        <SidebarMenuBadge className="bg-brand text-white">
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
      </SidebarContent>
      <SidebarFooter className="border-t border-border">
        <SidebarMenu>
          <SidebarMenuItem>
            {adminHubExternalNavItem.external ? (
              <SidebarMenuButton
                tooltip={adminHubExternalNavItem.title}
                render={
                  <a
                    href={adminHubExternalNavItem.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={externalAriaLabel(adminHubExternalNavItem)}
                    className={cn('min-h-11')}
                  />
                }
              >
                <OppgaverIcon className="h-4 w-4 shrink-0" aria-hidden />
                <span>{adminHubExternalNavItem.title}</span>
                <ExternalLink className="ml-auto h-3.5 w-3.5 opacity-60" aria-hidden />
              </SidebarMenuButton>
            ) : null}
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}