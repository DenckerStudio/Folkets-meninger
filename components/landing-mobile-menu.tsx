'use client';

import React, { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { landingMenuLinks } from '@/lib/landing-menu-links';
import { touchTargetIconButtonClass, touchTargetLinkClass } from '@/lib/touch-target';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/use-auth';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { useBodyOverlayFlag } from '@/hooks/use-body-overlay';
import { KontaktOssSidebarButton } from '@/components/contact/kontakt-oss-sidebar-button';
import { closeMobileMenuOnNavigateClick } from '@/lib/site/mobile-nav-link-close';
import { useCloseMobileMenuOnPathname } from '@/lib/site/use-close-mobile-menu-on-pathname';

type LandingMobileMenuContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
  panelId: string;
  toggleButtonRef: React.RefObject<HTMLButtonElement | null>;
};

const LandingMobileMenuContext = createContext<LandingMobileMenuContextValue | null>(null);

const PANEL_EASE = [0.32, 0.72, 0, 1] as const;

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusableElements(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null || el.getClientRects().length > 0,
  );
}

function useLandingMobileMenu() {
  const ctx = useContext(LandingMobileMenuContext);
  if (!ctx) {
    throw new Error('LandingMobileMenu components must be used within LandingMobileMenuProvider');
  }
  return ctx;
}

export function LandingMobileMenuProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const toggleButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  const closeMenu = useCallback(() => setOpen(false), []);
  useCloseMobileMenuOnPathname(closeMenu);

  useEffect(() => {
    if (wasOpenRef.current && !open) {
      const id = window.requestAnimationFrame(() => {
        toggleButtonRef.current?.focus();
      });
      return () => window.cancelAnimationFrame(id);
    }
    wasOpenRef.current = open;
    return undefined;
  }, [open]);

  const value: LandingMobileMenuContextValue = {
    open,
    setOpen,
    panelId,
    toggleButtonRef,
  };

  return <LandingMobileMenuContext.Provider value={value}>{children}</LandingMobileMenuContext.Provider>;
}

export function LandingMobileMenu() {
  const { open, setOpen, panelId, toggleButtonRef } = useLandingMobileMenu();
  const reducedMotion = usePrefersReducedMotion();

  return (
    <button
      ref={toggleButtonRef}
      type="button"
      className={cn(
        touchTargetIconButtonClass,
        'md:hidden rounded-lg text-foreground/80 transition-colors hover:bg-muted hover:text-brand-accent',
      )}
      aria-label={open ? 'Lukk meny' : 'Åpne meny'}
      aria-expanded={open}
      aria-controls={panelId}
      onClick={() => setOpen(!open)}
    >
      <span className="relative flex size-5 items-center justify-center" aria-hidden>
        <Menu
          className={cn(
            'absolute size-5 transition-all duration-200',
            open ? 'scale-75 opacity-0 rotate-90' : 'scale-100 opacity-100 rotate-0',
            reducedMotion && open && 'opacity-0',
          )}
        />
        <X
          className={cn(
            'absolute size-5 transition-all duration-200',
            open ? 'scale-100 opacity-100 rotate-0' : 'scale-75 opacity-0 -rotate-90',
            reducedMotion && !open && 'opacity-0',
          )}
        />
      </span>
    </button>
  );
}

export function LandingMobileMenuPanel() {
  const { user } = useAuth();
  const { open, setOpen, panelId } = useLandingMobileMenu();
  const links = landingMenuLinks(Boolean(user));
  const pathname = usePathname();
  const panelRef = useRef<HTMLElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  useBodyOverlayFlag(open);

  const close = useCallback(() => setOpen(false), [setOpen]);

  useEffect(() => {
    if (!open) return;

    const closeButton = panelRef.current?.querySelector<HTMLButtonElement>('[data-landing-sheet-close]');
    closeButton?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        return;
      }
      if (event.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const items = getFocusableElements(panel);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const inside = active != null && panel.contains(active);
      if (event.shiftKey && (!inside || active === first)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (!inside || active === last)) {
        event.preventDefault();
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
  }, [open, close]);

  const panelTransition = reducedMotion
    ? { duration: 0 }
    : { type: 'tween' as const, duration: 0.28, ease: PANEL_EASE };
  const backdropTransition = reducedMotion ? { duration: 0 } : { duration: 0.2, ease: PANEL_EASE };

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[80] md:hidden" role="presentation">
          <motion.button
            type="button"
            className="absolute inset-0 bg-overlay/50 supports-backdrop-filter:backdrop-blur-[1px]"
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
            aria-label="Mobilmeny"
            className="absolute inset-x-0 top-0 flex max-h-[min(85vh,520px)] flex-col overflow-hidden rounded-b-2xl border-b border-border bg-popover shadow-xl"
            initial={reducedMotion ? false : { y: '-100%' }}
            animate={{ y: 0 }}
            exit={reducedMotion ? undefined : { y: '-100%' }}
            transition={panelTransition}
            onClick={(event) => closeMobileMenuOnNavigateClick(event, close)}
          >
            <div className="flex items-center justify-between border-b border-border px-3 py-3 pt-[max(0.75rem,env(safe-area-inset-top,0px))] sm:px-6">
              <span className="text-sm font-semibold text-foreground">Meny</span>
              <button
                type="button"
                data-landing-sheet-close
                onClick={close}
                className={cn(
                  touchTargetIconButtonClass,
                  'rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-brand-accent',
                )}
                aria-label="Lukk"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <ul className="m-0 flex list-none flex-col gap-0.5 overflow-y-auto overscroll-contain px-3 py-2 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:px-6">
              {links.map((link) => {
                const active = pathname === link.href;
                return (
                  <li key={link.key}>
                    <Link
                      href={link.href}
                      className={cn(
                        touchTargetLinkClass,
                        'w-full rounded-xl px-2 text-base font-medium transition-colors',
                        active
                          ? 'bg-brand/10 text-brand-accent'
                          : 'text-foreground/80 hover:bg-muted hover:text-brand-accent',
                      )}
                      aria-current={active ? 'page' : undefined}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
              <li>
                <KontaktOssSidebarButton variant="landing" onNavigate={close} />
              </li>
            </ul>
          </motion.nav>
        </div>
      ) : null}
    </AnimatePresence>
  );
}