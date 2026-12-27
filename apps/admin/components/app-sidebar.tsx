"use client"

import type { ComponentProps } from "react"
import Link from "next/link"
import { SiteLogo } from "@/components/brand/site-logo"
import { AdminHubNav } from "@/admin-components/admin-hub-nav"
import {
  Sidebar,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { adminHubRoutes } from "@/lib/admin/hub-routes"
import type { AdminCmsSidebarLink } from "@/lib/cms/admin-entry"

type AppSidebarProps = ComponentProps<typeof Sidebar> & {
  navBadgeCounts?: Record<string, number>
  cmsLink?: AdminCmsSidebarLink | null
}

export function AppSidebar({ navBadgeCounts, cmsLink = null, ...props }: AppSidebarProps) {
  return (
    <Sidebar collapsible="icon" className="border-r border-border" {...props}>
      <SidebarHeader className="border-b border-border px-3 py-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className="min-h-11"
              render={<Link href={adminHubRoutes.oversikt} />}
            >
              <SiteLogo layout="symbol" className="size-8 shrink-0" />
              <span className="text-base font-semibold tracking-tight">Admin</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <AdminHubNav navBadgeCounts={navBadgeCounts} cmsLink={cmsLink} />
      <SidebarRail />
    </Sidebar>
  )
}