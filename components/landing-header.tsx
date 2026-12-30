'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogIn } from 'lucide-react';
import { LandingLogo } from '@/components/landing-logo';
import { FlagStripe } from '@/components/motion/flag-stripe';
import { cn } from '@/lib/utils';
import { routes } from '@/lib/routes';
import {
  landingHeaderNavLinkActiveClass,
  landingHeaderNavLinkClass,
} from '@/lib/landing/landing-header-nav';
import { touchTargetLinkClass } from '@/lib/touch-target';
import { useAuth } from '@/hooks/use-auth';
import {
  LandingMobileMenu,
  LandingMobileMenuPanel,
  LandingMobileMenuProvider,
} from '@/components/landing-mobile-menu';
import { TverrsokCommandPalette } from '@/components/search/tverrsok-command-palette';
import { Button } from '@/components/ui/button';
import { Search } from 'lucide-react';

function useScroll(threshold: number) {
  const [scrolled, setScrolled] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, [threshold]);

  return scrolled;
}

export function LandingHeader() {
  const scrolled = useScroll(10);
  const { user } = useAuth();
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = React.useState(false);

  return (
    <header
      data-site-chrome
      data-site-chrome-variant="landing"
      className={cn(
        'relative sticky top-0 z-[70] isolate w-full overflow-x-clip border-b border-border bg-background/95 pt-[env(safe-area-inset-top,0px)]',
        scrolled ? 'shadow-sm backdrop-blur-lg' : '',
      )}
    >
      <LandingMobileMenuProvider>
        <nav
          aria-label="Hovednavigasjon"
          className="relative z-[71] mx-auto flex h-16 w-full max-w-7xl min-w-0 items-center justify-between gap-2 px-3 sm:px-6 lg:px-8"
        >
          <Link
            href={routes.home}
            aria-label="Folkets Meninger – til forsiden"
            className="min-w-0 shrink rounded-md p-1 transition-opacity hover:opacity-90"
          >
            <LandingLogo
              appearance="auto"
              className="max-h-9 max-w-[min(52vw,11rem)] sm:max-h-10 sm:max-w-none"
            />
          </Link>
          <div className="relative z-[72] flex shrink-0 items-center gap-1 sm:gap-3">
            <Button
              type="button"
              variant="outline"
              className={cn(
                touchTargetLinkClass,
                'gap-2 border-border bg-background text-sm text-muted-foreground',
                'hover:border-brand/30 hover:bg-muted/50 hover:text-foreground',
              )}
              aria-label="Åpne søk"
              onClick={() => setSearchOpen(true)}
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden />
              <span className="hidden sm:inline">Søk</span>
              <kbd className="hidden rounded border border-border px-1.5 py-0.5 font-mono text-xs text-muted-foreground lg:inline">
                ⌘K
              </kbd>
            </Button>
            <TverrsokCommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
            <Link
              href={routes.home}
              className={cn(
                landingHeaderNavLinkClass,
                pathname === routes.home && landingHeaderNavLinkActiveClass,
              )}
              aria-current={pathname === routes.home ? 'page' : undefined}
            >
              Forside
            </Link>
            <Link href={routes.blogg} className={landingHeaderNavLinkClass}>
              Blogg
            </Link>
            <Link href={routes.omOss} className={landingHeaderNavLinkClass}>
              Om oss
            </Link>
            {user ? (
              <Link
                href={routes.dashboard}
                className={cn(
                  touchTargetLinkClass,
                  'hidden md:inline-flex justify-center whitespace-nowrap rounded-full bg-brand px-4 text-sm font-semibold text-brand-foreground transition-colors hover:bg-brand-accent',
                )}
              >
                Gå til dashboard
              </Link>
            ) : (
              <>
                <Link
                  href={routes.login}
                  aria-label="Logg inn"
                  className={cn(
                    touchTargetLinkClass,
                    'hidden md:inline-flex gap-1.5 whitespace-nowrap rounded-full border border-border bg-background px-3 text-sm font-semibold text-brand transition-colors hover:border-brand/40 hover:bg-muted/50 sm:px-4',
                  )}
                >
                  <LogIn className="size-4 shrink-0" />
                  Logg inn
                </Link>
                <Link
                  href={routes.saker}
                  className={cn(
                    touchTargetLinkClass,
                    'hidden md:inline-flex justify-center whitespace-nowrap rounded-full bg-brand px-3 text-sm font-semibold text-brand-foreground transition-colors hover:bg-brand-accent sm:px-4',
                  )}
                >
                  Saker
                </Link>
              </>
            )}
            <LandingMobileMenu />
          </div>
        </nav>
        <LandingMobileMenuPanel />
      </LandingMobileMenuProvider>
      <FlagStripe animate={pathname === '/'} />
    </header>
  );
}