'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X } from 'lucide-react';
import type { PrimaryNavLink } from '@/lib/site-nav-links';
import { cn } from '@/lib/utils';
import { touchTargetIconButtonClass, touchTargetLinkClass } from '@/lib/touch-target';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { useBodyOverlayFlag } from '@/hooks/use-body-overlay';

const PANEL_EASE = [0.32, 0.72, 0, 1] as const;

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusableElements(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null || el.getClientRects().length > 0,
  );
}

type AppPublicMobileNavProps = {
  links: PrimaryNavLink[];
  className?: string;
};

export function AppPublicMobileNav({ links, className }: AppPublicMobileNavProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  useBodyOverlayFlag(open);

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setOpen(false);
  }

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;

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
      const items = getFocusableElements(panel);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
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
  }, [open, close]);

  useEffect(() => {
    if (!open) {
      const id = window.requestAnimationFrame(() => toggleRef.current?.focus());
      return () => window.cancelAnimationFrame(id);
    }
    return undefined;
  }, [open]);

  const panelTransition = reducedMotion
    ? { duration: 0 }
    : { type: 'tween' as const, duration: 0.28, ease: PANEL_EASE };
  const backdropTransition = reducedMotion ? { duration: 0 } : { duration: 0.2, ease: PANEL_EASE };

  return (
    <div className={cn('md:hidden', className)}>
      <button
        ref={toggleRef}
        type="button"
        className={cn(
          touchTargetIconButtonClass,
          'relative rounded-full border border-input bg-background text-foreground transition-colors hover:bg-accent hover:text-accent-foreground',
        )}
        aria-label={open ? 'Lukk meny' : 'Åpne meny'}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="relative flex size-5 items-center justify-center" aria-hidden>
          <Menu
            className={cn(
              'absolute size-5 transition-all duration-200',
              open ? 'scale-75 opacity-0 rotate-90' : 'scale-100 opacity-100 rotate-0',
              reducedMotion && open && 'opacity-0',
              reducedMotion && !open && 'opacity-100',
            )}
          />
          <X
            className={cn(
              'absolute size-5 transition-all duration-200',
              open ? 'scale-100 opacity-100 rotate-0' : 'scale-75 opacity-0 -rotate-90',
              reducedMotion && !open && 'opacity-0',
              reducedMotion && open && 'opacity-100',
            )}
          />
        </span>
      </button>

      <AnimatePresence>
        {open ? (
          <div className="fixed inset-0 z-[80]" role="presentation">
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
              <ul className="m-0 flex list-none flex-col gap-0.5 p-3 pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
                {links.map((link) => {
                  const active = link.isActive(pathname ?? '');
                  return (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        onClick={close}
                        className={cn(
                          touchTargetLinkClass,
                          'w-full rounded-xl px-3 text-base font-medium transition-colors',
                          active
                            ? 'bg-brand/10 text-brand'
                            : 'text-foreground hover:bg-muted',
                        )}
                        aria-current={active ? 'page' : undefined}
                      >
                        {link.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </motion.nav>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}