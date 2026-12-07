'use client';

import { createContext, useContext, useMemo } from 'react';

type GuestNavVisibilityContextValue = {
  hiddenHrefs: ReadonlySet<string>;
};

const GuestNavVisibilityContext = createContext<GuestNavVisibilityContextValue>({
  hiddenHrefs: new Set(),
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