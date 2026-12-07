'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { LogIn } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { usePathname, useRouter } from 'next/navigation';
import { isDashboardPath, isPublicProfilePath, routes } from '@/lib/routes';
import { loginWithNext } from '@/lib/safe-redirect';
import { headerPrimaryNavLinks, loggedInHeaderNavLink } from '@/lib/site-nav-links';
import { touchTargetIconButtonClass, touchTargetLinkClass } from '@/lib/touch-target';
import { DashboardNavMenuButton } from '@/components/dashboard/dashboard-nav-context';
import { ProfileMenuDropdown } from '@/components/profile/profile-menu-dropdown';
import { NotificationsBell } from '@/components/notifications/notifications-bell';

export function Header() {
  const scrolled = useScroll(10);
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const inDashboard = isDashboardPath(pathname);
  const isLoggedIn = !!user;
  const loginHref = loginWithNext(pathname);
  const logoHref = isPublicProfilePath(pathname)
    ? routes.home
    : isLoggedIn
      ? routes.utforsk
      : routes.home;
  const handleSignOut = async () => {
    const { getBrowserSupabase } = await import('@/lib/supabase');
    await getBrowserSupabase().auth.signOut();
    router.push(routes.home);
    router.refresh();
  };


  return (
    <header
      data-site-chrome
      data-site-chrome-variant="app"
      className={cn(
        'sticky top-0 z-50 w-full border-b bg-background/95 pt-[env(safe-area-inset-top,0px)] supports-[backdrop-filter]:bg-background/80',
        scrolled ? 'border-border shadow-sm backdrop-blur-lg' : 'border-border/60',
      )}
    >
      <nav className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href={logoHref}
            className="rounded-md p-1 transition-opacity hover:opacity-90"
            aria-label={
              logoHref === routes.home
                ? 'Folkets Meninger – til forsiden'
                : 'Folkets Meninger – til Utforsk'
            }
          >
            <FolketsMeningerLogo />
          </Link>
          {!inDashboard || isLoggedIn ? (
            <nav className="ml-2 hidden items-center gap-1 md:flex" aria-label="Hovedmeny">
              {!inDashboard
                ? headerPrimaryNavLinks(isLoggedIn).map((link) => {
                    const active = link.isActive(pathname ?? '');
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        className={cn(
                          touchTargetLinkClass,
                          'rounded-lg px-3 text-sm font-medium transition-colors',
                          active
                            ? 'bg-brand/10 text-brand'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        )}
                      >
                        {link.label}
                      </Link>
                    );
                  })
                : (
                    <Link
                      href={loggedInHeaderNavLink.href}
                      className={cn(
                        touchTargetLinkClass,
                        'rounded-lg px-3 text-sm font-medium transition-colors',
                        loggedInHeaderNavLink.isActive(pathname ?? '')
                          ? 'bg-brand/10 text-brand'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                      )}
                    >
                      {loggedInHeaderNavLink.label}
                    </Link>
                  )}
            </nav>
          ) : null}
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <NotificationsBell enabled={isLoggedIn} loginHref={loginHref} />
          {isLoggedIn ? (
            <div className={cn(inDashboard ? 'hidden md:block' : 'block')}>
              <Suspense fallback={<ProfileMenuDropdownFallback />}>
                <ProfileMenuDropdown
                  onSignOut={handleSignOut}
                  user={user}
                  trigger={inDashboard ? 'avatar' : 'icon'}
                />
              </Suspense>
            </div>
          ) : (
            <>
              <Button
                variant="outline"
                nativeButton={false}
                className={cn(touchTargetIconButtonClass, 'h-11 gap-1.5 px-4')}
                aria-label="Logg inn"
                render={<Link href={loginHref} aria-label="Logg inn" />}
              >
                <LogIn className="size-4" aria-hidden />
                <span className="hidden min-[380px]:inline">Logg inn</span>
              </Button>
              {inDashboard ? null : (
                <Button
                  nativeButton={false}
                  className={cn(touchTargetLinkClass, 'hidden h-11 px-4 sm:inline-flex')}
                  render={<Link href={loginHref} />}
                >
                  Kom i gang
                </Button>
              )}
            </>
          )}
          {inDashboard ? (
            <DashboardNavMenuButton
              className={cn(
                touchTargetIconButtonClass,
                'rounded-full border border-input bg-background text-foreground transition-colors hover:bg-accent hover:text-accent-foreground xl:hidden',
              )}
            />
          ) : null}
        </div>
      </nav>
    </header>
  );
}

function ProfileMenuDropdownFallback() {
  return (
    <div
      className={cn(touchTargetIconButtonClass, 'relative rounded-full border border-border bg-muted')}
      aria-hidden
    />
  );
}

function useScroll(threshold: number) {
  const [scrolled, setScrolled] = React.useState(false);

  const onScroll = React.useCallback(() => {
    setScrolled(window.scrollY > threshold);
  }, [threshold]);

  React.useEffect(() => {
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, [onScroll]);

  React.useEffect(() => {
    onScroll();
  }, [onScroll]);

  return scrolled;
}

function FolketsMeningerLogo() {
  return (
    <div className="flex items-center gap-2.5">
      <svg viewBox="0 0 200 250" className="h-10 w-8 shrink-0" xmlns="http://www.w3.org/2000/svg" aria-hidden>
        <clipPath id="fs-nav-bubble">
          <path d="M 40 0 H 160 A 40 40 0 0 1 200 40 V 160 A 40 40 0 0 1 160 200 H 140 L 145 240 L 100 200 H 40 A 40 40 0 0 1 0 160 V 40 A 40 40 0 0 1 40 0 Z" />
        </clipPath>
        <g clipPath="url(#fs-nav-bubble)">
          <rect width="200" height="250" fill="#ba0c2f" />
          <rect x="60" y="0" width="30" height="250" fill="white" />
          <rect x="0" y="80" width="200" height="30" fill="white" />
          <rect x="70" y="0" width="10" height="250" fill="#00205b" />
          <rect x="0" y="90" width="200" height="10" fill="#00205b" />
          <path d="M 0 150 L 90 60 L 120 90 L 220 -10 L 220 250 L 0 250 Z" fill="#ba0c2f" />
          <path
            d="M -10 160 L 90 60 L 120 90 L 230 -20"
            fill="none"
            stroke="white"
            strokeWidth="16"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="120" cy="90" r="14" fill="#00205b" stroke="white" strokeWidth="6" />
        </g>
      </svg>
      <div className="flex flex-col justify-center font-extrabold tracking-tight">
        <span className="text-brand text-[0.65rem] leading-none sm:text-sm">FOLKETS</span>
        <span className="text-brand-accent text-[0.65rem] leading-none sm:text-sm">MENINGER</span>
      </div>
    </div>
  );
}
