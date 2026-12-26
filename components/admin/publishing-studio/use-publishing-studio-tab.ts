'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  parsePublishingStudioTab,
  publiseringsstudioHref,
  type PublishingStudioTab,
} from '@/lib/admin/publishing-studio/navigation';

export function usePublishingStudioTab(initialTab: PublishingStudioTab): [
  PublishingStudioTab,
  (tab: PublishingStudioTab) => void,
] {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [tab, setTabState] = useState<PublishingStudioTab>(initialTab);

  useEffect(() => {
    const fromUrl = parsePublishingStudioTab(searchParams.get('fane') ?? undefined);
    const timeout = window.setTimeout(() => {
      setTabState(fromUrl);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [searchParams]);

  const setTab = useCallback(
    (next: PublishingStudioTab) => {
      setTabState(next);
      const href = publiseringsstudioHref(next);
      const parsed = new URL(href, 'http://placeholder.local');
      const qs = parsed.search;
      router.replace(qs ? `${pathname}${parsed.search}` : pathname, { scroll: false });
    },
    [pathname, router],
  );

  return [tab, setTab];
}