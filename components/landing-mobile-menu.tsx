'use client';

import React, { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { landingMenuLinks } from '@/lib/landing-menu-links';
import { touchTargetIconButtonClass, touchTargetLinkClass } from '@/lib/touch-target';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/use-auth';

type LandingMobileMenuContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
  panelId: string;
  toggleButtonRef: React.RefObject<HTMLButtonElement | null>;
};

const LandingMobileMenuContext = createContext<LandingMobileMenuContextValue | null>(null);

function useLandingMobileMenu() {
  const ctx = useContext(LandingMobileMenuContext);
  if (!ctx) {
    throw new Error('LandingMobileMenu components must be used within LandingMobileMenuProvider');
  }
  return ctx;
}

function scrollToOmOssOnHome() {
  document.getElementById('om-oss')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  window.history.replaceState(null, '', '/#om-oss');
}

export function LandingMobileMenuProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);
  const panelId = useId();
  const toggleButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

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

  return (
    <button
      ref={toggleButtonRef}
      type="button"
      className={cn(
        touchTargetIconButtonClass,
        'md:hidden rounded-lg text-[#001433]/80 transition-colors hover:bg-[#00205b]/[0.06] hover:text-[#ba0c2f]',
      )}
      aria-label={open ? 'Lukk meny' : 'Åpne meny'}
      aria-expanded={open}
      aria-controls={panelId}
      onClick={() => setOpen(!open)}
    >
      {open ? <X className="size-5 shrink-0" aria-hidden /> : <Menu className="size-5 shrink-0" aria-hidden />}
    </button>
  );
}

export function LandingMobileMenuPanel() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { open, setOpen, panelId } = useLandingMobileMenu();
  const links = landingMenuLinks(Boolean(user));

  const close = useCallback(() => setOpen(false), [setOpen]);

  if (!open) return null;

  return (
    <div
      id={panelId}
      className="absolute left-0 right-0 top-full z-[72] border-b border-[#00205b]/10 bg-white shadow-sm md:hidden"
    >
      <nav aria-label="Mobilmeny" className="mx-auto flex w-full max-w-7xl flex-col px-3 py-2 sm:px-6">
        {links.map((link) => {
          if (link.key === 'om-oss') {
            return (
              <a
                key={link.key}
                href={link.href}
                className={cn(
                  touchTargetLinkClass,
                  'w-full px-2 text-base font-medium text-[#001433]/80 transition-colors hover:text-[#ba0c2f]',
                )}
                onClick={(event) => {
                  if (pathname === '/') {
                    event.preventDefault();
                    scrollToOmOssOnHome();
                  }
                  close();
                }}
              >
                {link.label}
              </a>
            );
          }

          return (
            <Link
              key={link.key}
              href={link.href}
              className={cn(
                touchTargetLinkClass,
                'w-full px-2 text-base font-medium text-[#001433]/80 transition-colors hover:text-[#ba0c2f]',
              )}
              onClick={close}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}