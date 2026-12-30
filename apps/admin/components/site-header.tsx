import type { ReactNode } from "react"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"

type SiteHeaderProps = {
  title?: string
  trailing?: ReactNode
}

export function SiteHeader({
  title = "Admin-hub",
  trailing,
}: SiteHeaderProps) {
  return (
    <header className="flex h-(--header-height) min-h-14 shrink-0 items-center gap-2 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
      <div className="flex w-full min-h-14 items-center gap-2 px-4 lg:px-6">
        <SidebarTrigger className="hidden min-h-11 min-w-11 -ml-1 md:inline-flex" />
        <Separator
          orientation="vertical"
          className="mx-2 hidden h-4 data-vertical:self-auto md:block"
        />
        <p className="min-w-0 flex-1 truncate text-base font-medium text-muted-foreground">
          {title}
        </p>
        {trailing ? <div className="flex shrink-0 items-center gap-2">{trailing}</div> : null}
      </div>
    </header>
  )
}