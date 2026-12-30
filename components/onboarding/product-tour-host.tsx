'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ProductTour } from '@/components/onboarding/product-tour';
import { useDashboardNavOptional } from '@/components/dashboard/dashboard-nav-context';
import { useAuth } from '@/hooks/use-auth';
import { useFormbricksTransientSuppression } from '@/hooks/use-formbricks-transient-suppression';
import type { SignupUsagePurpose } from '@/lib/onboarding/signup-profile-config';
import { clearPersistedTourIndex } from '@/lib/onboarding/product-tour-session';
import {
  PRODUCT_TOUR_EVENT,
  PRODUCT_TOUR_QUERY,
  PRODUCT_TOUR_STORAGE_KEY,
} from '@/lib/onboarding/tour-constants';
import { isDashboardPath, routes } from '@/lib/routes';

function isProductTourHostPath(pathname: string, tourActive: boolean): boolean {
  if (isDashboardPath(pathname)) return true;
  if (!tourActive) return false;
  return pathname === routes.blogg || pathname.startsWith(`${routes.blogg}/`);
}

function readLocalTourCompleted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(PRODUCT_TOUR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeLocalTourCompleted() {
  try {
    window.localStorage.setItem(PRODUCT_TOUR_STORAGE_KEY, '1');
  } catch {
    // ignore
  }
}

export function ProductTourHost() {
  const { user, loading } = useAuth();
  const nav = useDashboardNavOptional();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [dismissed, setDismissed] = useState(false);
  const [replayNonce, setReplayNonce] = useState(0);
  const [purposes, setPurposes] = useState<SignupUsagePurpose[]>([]);
  const requested = searchParams.get(PRODUCT_TOUR_QUERY) === '1';
  const replaying = replayNonce > 0;
  const tourActive = requested || replaying;
  const hostVisible = isProductTourHostPath(pathname ?? '', tourActive);
  const open = hostVisible && !loading && !!user && !dismissed && tourActive;

  useFormbricksTransientSuppression('tour', open);

  useEffect(() => {
    if (!user) return;
    fetch('/api/user/personalization', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const list = json?.personalization?.usage_purposes;
        if (Array.isArray(list)) {
          setPurposes(
            list.filter((p: unknown): p is SignupUsagePurpose =>
              typeof p === 'string' &&
              (p === 'read_cases' ||
                p === 'vote' ||
                p === 'share_opinion' ||
                p === 'follow_stortinget' ||
                p === 'other'),
            ),
          );
        }
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    const onStart = () => {
      try {
        window.localStorage.removeItem(PRODUCT_TOUR_STORAGE_KEY);
      } catch {
        // ignore
      }
      clearPersistedTourIndex();
      setDismissed(false);
      setReplayNonce((value) => value + 1);
      if (!requested) {
        const sep = pathname.includes('?') ? '&' : '?';
        router.replace(`${pathname}${sep}${PRODUCT_TOUR_QUERY}=1`, { scroll: false });
      }
    };
    window.addEventListener(PRODUCT_TOUR_EVENT, onStart);
    return () => window.removeEventListener(PRODUCT_TOUR_EVENT, onStart);
  }, [pathname, requested, router]);

  const clearTourQuery = useCallback(() => {
    if (!requested) return;
    const params = new URLSearchParams(searchParams.toString());
    params.delete(PRODUCT_TOUR_QUERY);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [pathname, requested, router, searchParams]);

  const finish = useCallback(async () => {
    setDismissed(true);
    setReplayNonce(0);
    clearPersistedTourIndex();
    nav?.setOpen(false);
    writeLocalTourCompleted();
    clearTourQuery();
    try {
      await fetch('/api/user/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'tour_complete' }),
      });
    } catch {
      // local flag is enough
    }
  }, [clearTourQuery, nav]);

  if (!open) return null;

  return (
    <ProductTour
      key={replayNonce}
      purposes={purposes}
      onRequestNavOpen={() => nav?.setOpen(true)}
      onRequestNavClose={() => nav?.setOpen(false)}
      onComplete={() => void finish()}
      onSkip={() => void finish()}
    />
  );
}