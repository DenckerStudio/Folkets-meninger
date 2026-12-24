'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { isRybbitSiteIdConfigured } from '@/lib/analytics/rybbit-flags';
import {
  RYBBIT_REPLAY_BLOCK_SELECTOR,
  RYBBIT_REPLAY_MASK_TEXT_SELECTORS_JSON,
  RYBBIT_SKIP_PATTERNS_JSON,
} from '@/lib/analytics/rybbit-masking';

function pathnameBlocksRybbit(pathname: string | null): boolean {
  if (!pathname) {
    return false;
  }
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return true;
  }
  if (pathname === '/dashboard/admin' || pathname.startsWith('/dashboard/admin/')) {
    return true;
  }
  return false;
}

export function RybbitScript() {
  const pathname = usePathname();

  if (!isRybbitSiteIdConfigured() || pathnameBlocksRybbit(pathname)) {
    return null;
  }

  const siteId = process.env.NEXT_PUBLIC_RYBBIT_SITE_ID!.trim();

  return (
    <Script
      id="rybbit-analytics"
      src={`/api/rybbit/script.js?siteId=${encodeURIComponent(siteId)}`}
      strategy="afterInteractive"
      data-site-id={siteId}
      data-replay-mask-all-inputs="true"
      data-replay-mask-text-selectors={RYBBIT_REPLAY_MASK_TEXT_SELECTORS_JSON}
      data-replay-block-selector={RYBBIT_REPLAY_BLOCK_SELECTOR}
      data-skip-patterns={RYBBIT_SKIP_PATTERNS_JSON}
    />
  );
}