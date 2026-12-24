'use client';

import { createContext, useContext, useMemo, useState } from 'react';

type PartyInlineMarkContextValue = {
  claimPartyIds: (ids: readonly string[]) => void;
  readonly claimedIds: ReadonlySet<string>;
};

const PartyInlineMarkContext = createContext<PartyInlineMarkContextValue | null>(null);

export function PartyInlineMarkProvider({ children }: { children: React.ReactNode }) {
  const [claimedIds] = useState(() => new Set<string>());

  const value = useMemo<PartyInlineMarkContextValue>(
    () => ({
      claimedIds,
      claimPartyIds: (ids) => {
        for (const id of ids) claimedIds.add(id);
      },
    }),
    [claimedIds],
  );

  return (
    <PartyInlineMarkContext.Provider value={value}>{children}</PartyInlineMarkContext.Provider>
  );
}

export function usePartyInlineMarkRegistry(): PartyInlineMarkContextValue {
  const ctx = useContext(PartyInlineMarkContext);
  if (!ctx) {
    return {
      claimedIds: new Set(),
      claimPartyIds: () => undefined,
    };
  }
  return ctx;
}