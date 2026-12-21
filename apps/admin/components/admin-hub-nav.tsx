'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { adminHubSections, adminNavIsActive } from '@/lib/admin/nav';
import {
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar';

type AdminHubNavProps = {
  navBadgeCounts?: Record<string, number>;
};

export function AdminHubNav({ navBadgeCounts = {} }: AdminHubNavProps) {
  const pathname = usePathname() ?? '';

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
                      className="min-h-11"
                      render={
                        <Link href={item.href} aria-current={active ? 'page' : undefined} />
                      }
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
  );
}