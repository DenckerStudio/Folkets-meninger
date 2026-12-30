'use client';

import { useLayoutEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Closes a mobile nav overlay in layout effect when the pathname changes,
 * before paint, so the drawer does not linger over the next route.
 */
export function useCloseMobileMenuOnPathname(close: () => void) {
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  const mountedRef = useRef(false);

  useLayoutEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      pathnameRef.current = pathname;
      return;
    }
    if (pathnameRef.current === pathname) return;
    pathnameRef.current = pathname;
    close();
  }, [pathname, close]);
}