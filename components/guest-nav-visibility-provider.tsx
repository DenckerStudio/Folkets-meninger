'use client';

import { createContext, useContext, useMemo } from 'react';
import { routes } from '@/lib/routes';

type GuestNavVisibilityContextValue = {
  hiddenHrefs: ReadonlySet<string>;
};

/** Safe fallback when no provider is mounted: hide thin hub links for guests. */
const SAFE_GUEST_HIDDEN_HREFS = new Set<string>([routes.folketsMeninger, routes.innsikt]);

const GuestNavVisibilityContext = createContext<GuestNavVisibilityContextValue>({
  hiddenHrefs: SAFE_GUEST_HIDDEN_HREFS,
});

export function GuestNavVisibilityProvider({
  hiddenHrefs,
  children,
}: {
  hiddenHrefs: readonly string[];
  children: React.ReactNode;
}) {
  const value = useMemo(
    () => ({ hiddenHrefs: new Set(hiddenHrefs) }),
    [hiddenHrefs],
  );

  return (
    <GuestNavVisibilityContext.Provider value={value}>{children}</GuestNavVisibilityContext.Provider>
  );
}

export function useGuestNavVisibility() {
  return useContext(GuestNavVisibilityContext);
}