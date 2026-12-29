'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Lock, LogIn, Menu, X } from 'lucide-react';
import type { SiteNavLinkItem } from '@/lib/site-nav-links';
import { TverrsokSearchNavLink } from '@/components/search/tverrsok-search-nav-link';
import { dashboardSidebarNavItems } from '@/lib/site-nav-links';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { touchTargetIconButtonClass, touchTargetLinkClass } from '@/lib/touch-target';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { useBodyOverlayFlag } from '@/hooks/use-body-overlay';
import { useAuth } from '@/hooks/use-auth';
import { useGuestNavVisibility } from '@/components/guest-nav-visibility-provider';
import { isHrefHiddenForGuest } from '@/lib/public-pages/guest-nav-visibility';
import { useSiteMobileChrome } from '@/components/site/site-mobile-chrome-context';
import { KontaktOssSidebarButton } from '@/components/contact/kontakt-oss-sidebar-button';
import { ProfileMenuAccountTrigger } from '@/components/profile/profile-menu-account-trigger';
import { loginWithNext } from '@/lib/safe-redirect';
import { getProfileDisplayName } from '@/lib/profile/user-display';
import { readNavPreviewMode } from '@/lib/site/nav-preview-fixture';
import { mobileNavLinkCloseHandlers } from '@/lib/site/mobile-nav-link-close';

const PANEL_EASE = [0.32, 0.72, 0, 1] as const;

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusableElements(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null || el.getClientRects().length > 0,
  );
}

function useIsMounted() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

type AppPublicMobileNavProps = {
  className?: string;
};

export function AppPublicMobileNav({ className }: AppPublicMobileNavProps) {
  const pathname = usePathname() ?? '';
  const searchParams = useSearchParams();
  const navPreview = readNavPreviewMode(searchParams.get('navPreview'));
  const { user, loading: authLoading } = useAuth();
  const { hiddenHrefs } = useGuestNavVisibility();
  const isLoggedIn = Boolean(user);
  const loginHref = loginWithNext(pathname);
  const isMounted = useIsMounted();

  const { publicNavOpen, closePublicNav, togglePublicNav, openProfileMenu, openPublicNav } =
    useSiteMobileChrome();
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  useBodyOverlayFlag(publicNavOpen);

  const navItems = useMemo(() => {
    return dashboardSidebarNavItems
      .filter((item) => item.href !== routes.tverrsok)
      .filter((item) => !isHrefHiddenForGuest(item.href, hiddenHrefs, isLoggedIn)) satisfies SiteNavLinkItem[];
  }, [hiddenHrefs, isLoggedIn]);

  const close = useCallback(() => closePublicNav(), [closePublicNav]);

  useEffect(() => {
    if (!publicNavOpen) return;

    const closeButton = panelRef.current?.querySelector<HTMLButtonElement>('[data-sheet-close]');
    closeButton?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close();
        return;
      }
      if (e.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = getFocusableElements(panel);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const inside = active != null && panel.contains(active);
      if (e.shiftKey && (!inside || active === first)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (!inside || active === last)) {
        e.preventDefault();
        first.focus();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [publicNavOpen, close]);

  useEffect(() => {
    if (navPreview === 'profile-open') {
      openProfileMenu();
    }
  }, [navPreview, openProfileMenu]);

  useEffect(() => {
    if (navPreview === 'guest' || navPreview === 'logged-in') {
      openPublicNav();
    }
  }, [navPreview, openPublicNav]);

  useEffect(() => {
    if (!publicNavOpen) {
      const id = window.requestAnimationFrame(() => toggleRef.current?.focus());
      return () => window.cancelAnimationFrame(id);
    }
    return undefined;
  }, [publicNavOpen]);

  const panelTransition = reducedMotion
    ? { duration: 0 }
    : { type: 'tween' as const, duration: 0.28, ease: PANEL_EASE };
  const backdropTransition = reducedMotion ? { duration: 0 } : { duration: 0.2, ease: PANEL_EASE };

  const drawer = (
    <AnimatePresence>
      {publicNavOpen ? (
        <div className="fixed inset-0 z-[80] md:hidden" role="presentation">
          <motion.button
            type="button"
            className="absolute inset-0 bg-overlay/50 supports-backdrop-filter:backdrop-blur-[2px]"
            aria-label="Lukk meny"
            onClick={close}
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            transition={backdropTransition}
          />
          <motion.nav
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-modal="true"
            aria-label="Hovedmeny"
            className="absolute inset-y-0 right-0 flex w-[min(88vw,320px)] flex-col border-l border-border bg-popover shadow-2xl"
            initial={reducedMotion ? false : { x: '100%' }}
            animate={{ x: 0 }}
            exit={reducedMotion ? undefined : { x: '100%' }}
            transition={panelTransition}
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top,0px))]">
              <span className="text-sm font-semibold text-foreground">Meny</span>
              <button
                type="button"
                data-sheet-close
                onClick={close}
                className={cn(
                  touchTargetIconButtonClass,
                  'rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
                )}
                aria-label="Lukk"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <ul className="m-0 flex min-h-0 flex-1 list-none flex-col gap-2 overflow-y-auto overscroll-contain p-3">
              <li>
                <TverrsokSearchNavLink variant="drawer" onNavigate={close} />
              </li>
              {navItems.map((item, index) => {
                const active = item.isActive?.(pathname) ?? false;
                const Icon = item.icon;
                const motionProps = reducedMotion
                  ? {}
                  : {
                      initial: { opacity: 0, x: 12 } as const,
                      animate: { opacity: 1, x: 0 } as const,
                      transition: { delay: 0.05 + index * 0.025, duration: 0.22, ease: PANEL_EASE },
                    };
                return (
                  <motion.li key={item.href} {...motionProps}>
                    <Link
                      href={item.href}
                      {...mobileNavLinkCloseHandlers(close)}
                      className={cn(
                        touchTargetLinkClass,
                        'flex w-full items-center gap-3 rounded-xl border-l-[3px] px-3 text-[0.9375rem] font-medium transition-colors',
                        active
                          ? 'border-brand bg-brand/10 text-brand'
                          : 'border-transparent text-foreground hover:bg-muted/70',
                      )}
                      aria-current={active ? 'page' : undefined}
                    >
                      <Icon className="h-[1.125rem] w-[1.125rem] shrink-0" aria-hidden />
                      <span className="flex-1">{item.title}</span>
                      {!user && item.loginRequired ? (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                      ) : null}
                    </Link>
                  </motion.li>
                );
              })}
              <motion.li
                {...(reducedMotion
                  ? {}
                  : {
                      initial: { opacity: 0, x: 12 } as const,
                      animate: { opacity: 1, x: 0 } as const,
                      transition: {
                        delay: 0.05 + navItems.length * 0.025,
                        duration: 0.22,
                        ease: PANEL_EASE,
                      },
                    })}
              >
                <KontaktOssSidebarButton variant="drawer" onNavigate={close} />
              </motion.li>
            </ul>
            <div className="shrink-0 border-t border-border px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
              <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Konto
              </p>
              {authLoading ? (
                <div className="h-11 w-full animate-pulse rounded-xl bg-muted/60" aria-hidden />
              ) : !user ? (
                <Link
                  href={loginHref}
                  {...mobileNavLinkCloseHandlers(close)}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted/50"
                >
                  <LogIn className="h-4 w-4 shrink-0" aria-hidden />
                  Logg inn
                </Link>
              ) : (
                <button
                  type="button"
                  className="inline-flex w-full min-w-0 border-0 bg-transparent p-0 text-left"
                  aria-haspopup="menu"
                  aria-label={`Profilmeny for ${getProfileDisplayName(user)}`}
                  onClick={() => {
                    close();
                    openProfileMenu();
                  }}
                >
                  <ProfileMenuAccountTrigger user={user} />
                </button>
              )}
            </div>
          </motion.nav>
        </div>
      ) : null}
    </AnimatePresence>
  );

  return (
    <>
      <div className={cn('md:hidden', className)}>
        {publicNavOpen ? null : (
          <button
            ref={toggleRef}
            type="button"
            className={cn(
              touchTargetIconButtonClass,
              'relative rounded-full border border-input bg-background text-foreground transition-colors hover:bg-accent hover:text-accent-foreground',
            )}
            aria-label="Åpne meny"
            aria-expanded={publicNavOpen}
            aria-controls={panelId}
            onClick={togglePublicNav}
          >
            <Menu className="size-5" aria-hidden />
          </button>
        )}
      </div>
      {isMounted ? createPortal(drawer, document.body) : null}
    </>
  );
}