"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import type { LucideIcon } from "lucide-react";
import { LogOut, Shield, UserCircle } from "lucide-react";
import { ProfileMenuAccountTrigger } from "@/components/profile/profile-menu-account-trigger";
import { ProfileMenuAvatarTrigger } from "@/components/profile/profile-menu-avatar-trigger";
import { getProfileDisplayName } from "@/lib/profile/user-display";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Dialog } from "@/components/ui/dialog";
import { MIN_SIDE_NAV_ITEMS, isMinSidePath, resolveMinSideSectionId } from "@/lib/min-side/sections";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { useIsMobile } from "@/hooks/use-mobile";
import { isAdminActive } from "@/lib/site-nav-links";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { useSiteMobileChromeOptional } from "@/components/site/site-mobile-chrome-context";

type ProfileMenuEntry = {
  id: string;
  label: string;
  icon: LucideIcon;
  destructive?: boolean;
};

type ProfileMenuDropdownProps = {
  onSignOut: () => void | Promise<void>;
  className?: string;
  trigger?: "icon" | "account" | "avatar";
  user?: User | null;
  /** Coordinates open state with the public mobile sidenav overlay. */
  chromeManaged?: boolean;
  /** Render only the mobile sheet/logout dialog (trigger lives elsewhere). */
  headlessChrome?: boolean;
};

function ProfileMenuItems({
  items,
  activeItemId,
  onSelect,
}: {
  items: ProfileMenuEntry[];
  activeItemId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <>
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeItemId === item.id;
        return (
          <DropdownMenuItem
            key={item.id}
            variant={item.destructive ? "destructive" : "default"}
            className={cn(
              "min-h-11 gap-3 px-2 py-2",
              isActive && !item.destructive && "bg-muted font-medium text-foreground",
            )}
            onClick={() => onSelect(item.id)}
          >
            <Icon className="size-[18px] shrink-0" aria-hidden />
            <span>{item.label}</span>
          </DropdownMenuItem>
        );
      })}
    </>
  );
}

function ProfileMenuSheetItems({
  items,
  activeItemId,
  onSelect,
}: {
  items: ProfileMenuEntry[];
  activeItemId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0" role="menu">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeItemId === item.id;
        return (
          <li key={item.id} role="none">
            <button
              type="button"
              role="menuitem"
              className={cn(
                "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors",
                item.destructive
                  ? "text-destructive hover:bg-destructive/10"
                  : isActive
                    ? "bg-muted text-foreground"
                    : "text-foreground hover:bg-muted",
              )}
              onClick={() => onSelect(item.id)}
            >
              <Icon className="size-[18px] shrink-0" aria-hidden />
              {item.label}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function ProfileMenuDropdown({
  onSignOut,
  className,
  trigger = "icon",
  user = null,
  chromeManaged = false,
  headlessChrome = false,
}: ProfileMenuDropdownProps) {
  const router = useRouter();
  const mobileChrome = useSiteMobileChromeOptional();
  const pathname = usePathname() ?? "";
  const isAdminUser = useIsAdmin();
  const isMobile = useIsMobile();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const useAccountSheet = isMobile && trigger === "account";

  const sheetOpenState =
    chromeManaged && mobileChrome ? mobileChrome.profileMenuOpen : sheetOpen;
  const setSheetOpenState = (open: boolean) => {
    if (chromeManaged && mobileChrome) {
      mobileChrome.notifyProfileMenuOpenChange(open);
      return;
    }
    setSheetOpen(open);
  };

  const openProfileFromAccount = () => {
    if (chromeManaged && mobileChrome) {
      mobileChrome.openProfileMenu();
      return;
    }
    setSheetOpen(true);
  };

  const closeChromePanels = () => {
    mobileChrome?.closeAllPanels();
  };

  const onMinSide = isMinSidePath(pathname);
  const activeSection = onMinSide ? resolveMinSideSectionId(pathname) : null;

  const activeItemId = useMemo(() => {
    if (isAdminActive(pathname)) return "admin";
    if (activeSection) return activeSection;
    return null;
  }, [activeSection, pathname]);

  const items = useMemo((): ProfileMenuEntry[] => {
    const menuItems: ProfileMenuEntry[] = [];

    if (!onMinSide) {
      menuItems.push({
        id: "min-side",
        label: "Min side",
        icon: UserCircle,
      });
    }

    menuItems.push(
      ...MIN_SIDE_NAV_ITEMS.filter((item) => item.id !== "oversikt").map((item) => ({
        id: item.id,
        label: item.label,
        icon: item.icon,
      })),
    );

    if (isAdminUser) {
      menuItems.push({
        id: "admin",
        label: "Admin",
        icon: Shield,
      });
    }

    menuItems.push({
      id: "logout",
      label: "Logg ut",
      icon: LogOut,
      destructive: true,
    });

    return menuItems;
  }, [isAdminUser, onMinSide]);

  const handleSelect = (id: string) => {
    if (id === "logout") {
      setSheetOpenState(false);
      closeChromePanels();
      setLogoutOpen(true);
      return;
    }

    setSheetOpenState(false);
    setDropdownOpen(false);
    closeChromePanels();

    if (id === "admin") {
      router.push(routes.admin);
      return;
    }

    if (id === "min-side") {
      router.push(routes.minSide);
      return;
    }

    const section = MIN_SIDE_NAV_ITEMS.find((item) => item.id === id);
    if (section) {
      router.push(section.href);
    }
  };

  const confirmSignOut = async () => {
    setSigningOut(true);
    try {
      await onSignOut();
      setLogoutOpen(false);
    } finally {
      setSigningOut(false);
    }
  };

  const displayName = user ? getProfileDisplayName(user) : "";
  const email = user?.email ?? "";

  const triggerNode =
    trigger === "account" && user ? (
      <ProfileMenuAccountTrigger user={user} />
    ) : trigger === "avatar" && user ? (
      <ProfileMenuAvatarTrigger user={user} />
    ) : null;

  const triggerClassName =
    trigger === "account"
      ? "inline-flex w-full min-w-0 border-0 bg-transparent p-0 text-left"
      : trigger === "avatar"
        ? "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0"
        : cn(
            "inline-flex h-11 w-11 items-center justify-center rounded-full border border-border bg-popover text-muted-foreground shadow-sm transition-colors hover:bg-muted",
          );

  const headerBlock =
    user && (trigger === "avatar" || useAccountSheet) ? (
      <div className="px-2 pb-2">
        {displayName ? <p className="truncate text-sm font-semibold text-foreground">{displayName}</p> : null}
        {email ? <p className="truncate text-xs text-muted-foreground">{email}</p> : null}
      </div>
    ) : null;

  if (headlessChrome && !useAccountSheet) {
    return null;
  }

  const accountSheet = (
    <>
      {headlessChrome ? null : (
        <button
          type="button"
          className={cn(triggerClassName, className)}
          aria-haspopup="menu"
          aria-expanded={sheetOpenState}
          aria-label="Profilmeny"
          onClick={openProfileFromAccount}
        >
          {triggerNode}
        </button>
      )}
      <Sheet open={sheetOpenState} onOpenChange={setSheetOpenState}>
        <SheetContent side="right" className="z-[90] w-[min(88vw,320px)] gap-0 p-0 sm:max-w-sm">
          <SheetHeader className="border-b border-border px-4 py-3 text-left">
            <SheetTitle className="text-base">Profilmeny</SheetTitle>
            {headerBlock}
          </SheetHeader>
          <div className="overflow-y-auto p-3 pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
            <ProfileMenuSheetItems items={items} activeItemId={activeItemId} onSelect={handleSelect} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );

  if (useAccountSheet) {
    return (
      <>
        {accountSheet}
        <Dialog
          open={logoutOpen}
          onClose={() => {
            if (!signingOut) setLogoutOpen(false);
          }}
          title="Logg ut?"
          description="Er du sikker på at du vil logge ut?"
          size="md"
          className="sm:max-w-md"
          footer={
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLogoutOpen(false)}
                disabled={signingOut}
                className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
              >
                Avbryt
              </button>
              <button
                type="button"
                onClick={() => void confirmSignOut()}
                disabled={signingOut}
                className="rounded-lg bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground transition-colors hover:bg-destructive/90 disabled:opacity-50"
              >
                {signingOut ? "Logger ut…" : "Logg ut"}
              </button>
            </div>
          }
        >
          <span className="sr-only">Bekreft utlogging</span>
        </Dialog>
      </>
    );
  }

  const dropdownOpenState =
    chromeManaged && mobileChrome && isMobile ? mobileChrome.profileMenuOpen : dropdownOpen;
  const onDropdownOpenChange = (open: boolean) => {
    if (chromeManaged && mobileChrome && isMobile) {
      mobileChrome.notifyProfileMenuOpenChange(open);
      return;
    }
    if (isMobile && mobileChrome && open) {
      mobileChrome.openProfileMenu();
      return;
    }
    if (isMobile && mobileChrome && !open) {
      mobileChrome.closeAllPanels();
    }
    setDropdownOpen(open);
  };

  return (
    <>
      <DropdownMenu open={isMobile ? dropdownOpenState : undefined} onOpenChange={onDropdownOpenChange}>
        <DropdownMenuTrigger
          className={cn(triggerClassName, className)}
          aria-label="Profilmeny"
        >
          {triggerNode ?? <UserCircle className="size-5" aria-hidden />}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          sideOffset={8}
          className="z-[90] w-[min(calc(100vw-2rem),280px)]"
        >
          <DropdownMenuGroup role="menu">
            {headerBlock ? (
              <>
                <DropdownMenuLabel className="font-normal">{headerBlock}</DropdownMenuLabel>
                <DropdownMenuSeparator />
              </>
            ) : null}
            <ProfileMenuItems items={items} activeItemId={activeItemId} onSelect={handleSelect} />
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog
        open={logoutOpen}
        onClose={() => {
          if (!signingOut) setLogoutOpen(false);
        }}
        title="Logg ut?"
        description="Er du sikker på at du vil logge ut?"
        size="md"
        className="sm:max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setLogoutOpen(false)}
              disabled={signingOut}
              className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              Avbryt
            </button>
            <button
              type="button"
              onClick={() => void confirmSignOut()}
              disabled={signingOut}
              className="rounded-lg bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground transition-colors hover:bg-destructive/90 disabled:opacity-50"
            >
              {signingOut ? "Logger ut…" : "Logg ut"}
            </button>
          </div>
        }
      >
        <span className="sr-only">Bekreft utlogging</span>
      </Dialog>
    </>
  );
}