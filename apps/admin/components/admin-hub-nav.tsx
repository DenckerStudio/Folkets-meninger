'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import {
  adminHubExternalNavItem,
  adminHubSections,
  adminNavIsActive,
  type AdminNavItem,
} from '@/lib/admin/nav';
import {
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';

function externalAriaLabel(item: AdminNavItem): string {
  return item.externalAriaLabel ?? `${item.title} (åpnes i ny fane)`;
}

type AdminHubNavProps = {
  navBadgeCounts?: Record<string, number>;
};

export function AdminHubNav({ navBadgeCounts = {} }: AdminHubNavProps) {
  const pathname = usePathname() ?? '';
  const OppgaverIcon = adminHubExternalNavItem.icon;

  return (
    <>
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
      <SidebarFooter className="border-t border-border">
        <SidebarMenu>
          <SidebarMenuItem>
            {adminHubExternalNavItem.external ? (
              <SidebarMenuButton
                tooltip={adminHubExternalNavItem.title}
                className="min-h-11"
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
    </>
  );
}