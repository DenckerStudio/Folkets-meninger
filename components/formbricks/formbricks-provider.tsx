'use client';

import { Suspense, useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { ensureFormbricksInitialized } from '@/lib/formbricks/bootstrap';
import { isFormbricksEnabled } from '@/lib/formbricks/flags';

function FormbricksSetup() {
  useEffect(() => {
    if (!isFormbricksEnabled()) return;
    void ensureFormbricksInitialized();
  }, []);

  return null;
}

function FormbricksRouteSync() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  useEffect(() => {
    if (!isFormbricksEnabled()) return;
    void ensureFormbricksInitialized().then((ok) => {
      if (!ok) return;
      void import('@formbricks/js').then((mod) => {
        void mod.default.registerRouteChange();
      });
    });
  }, [pathname, search]);

  return null;
}

export function FormbricksProvider() {
  if (!isFormbricksEnabled()) {
    return null;
  }

  return (
    <>
      <FormbricksSetup />
      <Suspense fallback={null}>
        <FormbricksRouteSync />
      </Suspense>
    </>
  );
}