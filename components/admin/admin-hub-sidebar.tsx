'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Shield } from 'lucide-react';
import { adminHubSections, adminNavIsActive } from '@/lib/admin/nav';
import {
  Sidebar,
  SidebarContent,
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

type AdminHubSidebarProps = {
  navBadgeCounts?: Record<string, number>;
};

export function AdminHubSidebar({ navBadgeCounts = {} }: AdminHubSidebarProps) {
  const pathname = usePathname() ?? '';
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
      <SidebarRail />
    </Sidebar>
  );
}