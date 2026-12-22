'use client';

import { Suspense, useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { isFormbricksEnabled } from '@/lib/formbricks/flags';
import { getFormbricksPublicConfig } from '@/lib/formbricks/public-config';

function FormbricksSetup() {
  useEffect(() => {
    if (!isFormbricksEnabled()) return;
    const config = getFormbricksPublicConfig();
    if (!config) return;

    void import('@formbricks/js').then((mod) => {
      void mod.default.setup({
        appUrl: config.appUrl,
        environmentId: config.environmentId,
      });
    });
  }, []);

  return null;
}

function FormbricksRouteSync() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  useEffect(() => {
    if (!isFormbricksEnabled()) return;
    void import('@formbricks/js').then((mod) => {
      mod.default.registerRouteChange();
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