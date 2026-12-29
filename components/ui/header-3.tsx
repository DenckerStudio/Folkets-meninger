'use client';

import React, { Suspense, useMemo } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { LogIn } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { isDashboardPath, isPublicProfilePath, routes } from '@/lib/routes';
import { loginWithNext } from '@/lib/safe-redirect';
import { forsidePrimaryNavLink, headerPrimaryNavLinks } from '@/lib/site-nav-links';
import { touchTargetIconButtonClass, touchTargetLinkClass } from '@/lib/touch-target';
import { SiteLogo } from '@/components/brand/site-logo';
import { ProfileMenuDropdown } from '@/components/profile/profile-menu-dropdown';
import { NotificationsBell } from '@/components/notifications/notifications-bell';
import { SiteHeaderPrimaryNav } from '@/components/site/site-header-primary-nav';
import { AppPublicMobileNav } from '@/components/site/app-public-mobile-nav';
import { SiteMobileChromeProvider } from '@/components/site/site-mobile-chrome-context';
import { useIsMobile } from '@/hooks/use-mobile';
import {
  NAV_PREVIEW_FIXTURE_USER,
  readNavPreviewMode,
} from '@/lib/site/nav-preview-fixture';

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
      ? routes.saker
      : routes.home;

  const primaryLinks = useMemo(() => {
    if (inDashboard && isLoggedIn) {
      return [forsidePrimaryNavLink];
    }
    return headerPrimaryNavLinks(isLoggedIn);
  }, [inDashboard, isLoggedIn]);

  const showPublicMobileNav = true;

  const handleSignOut = async () => {
    const { getBrowserSupabase } = await import('@/lib/supabase');
    await getBrowserSupabase().auth.signOut();
    router.push(routes.home);
    router.refresh();
  };

  const hideProfileOnMobile = showPublicMobileNav;

  return (
    <SiteMobileChromeProvider>
    <header
      data-site-chrome
      data-site-chrome-variant="app"
      className={cn(
        'sticky top-0 z-50 w-full border-b bg-background/95 pt-[env(safe-area-inset-top,0px)] supports-[backdrop-filter]:bg-background/80',
        scrolled ? 'border-border shadow-sm backdrop-blur-lg' : 'border-border/60',
      )}
    >
      <nav
        className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8"
        aria-label="Hovednavigasjon"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <Link
            href={logoHref}
            className="min-w-0 shrink rounded-md p-1 transition-opacity hover:opacity-90"
            aria-label={
              logoHref === routes.home
                ? 'Folkets Meninger – til forsiden'
                : 'Folkets Meninger – til Saker'
            }
          >
            <span className="md:hidden">
              <SiteLogo layout="symbol" className="h-9 w-9" />
            </span>
            <span className="hidden md:inline-flex">
              <SiteLogo className="max-h-9 max-w-[11rem] lg:max-h-10 lg:max-w-[11.5rem]" />
            </span>
          </Link>
          <SiteHeaderPrimaryNav
            links={primaryLinks}
            className="ml-1 hidden md:flex"
          />
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <NotificationsBell enabled={isLoggedIn} loginHref={loginHref} />
          {isLoggedIn ? (
            <div className={cn(hideProfileOnMobile ? 'hidden md:block' : 'block')}>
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
          <Suspense fallback={null}>
            <AppPublicMobileNav />
          </Suspense>
        </div>
      </nav>
    </header>
      {isLoggedIn || process.env.NODE_ENV === 'development' ? (
        <Suspense fallback={null}>
          <PublicMobileProfileChrome onSignOut={handleSignOut} user={user} />
        </Suspense>
      ) : null}
    </SiteMobileChromeProvider>
  );
}

function PublicMobileProfileChrome({
  user,
  onSignOut,
}: {
  user: ReturnType<typeof useAuth>['user'];
  onSignOut: () => void | Promise<void>;
}) {
  const isMobile = useIsMobile();
  const navPreview = readNavPreviewMode(useSearchParams().get('navPreview'));
  const previewUser =
    navPreview === 'logged-in' || navPreview === 'profile-open'
      ? NAV_PREVIEW_FIXTURE_USER
      : user;
  if (!isMobile && navPreview !== 'profile-open') return null;
  if (!previewUser) return null;

  return (
    <ProfileMenuDropdown
      onSignOut={onSignOut}
      user={previewUser}
      trigger="account"
      chromeManaged
      headlessChrome
    />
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
