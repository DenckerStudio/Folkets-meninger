'use client';

import type { ReactNode } from 'react';
import { AdminPublicSiteLinksContext } from '@/lib/admin/public-app-links';

export function AdminPublicSiteLinksProvider({ children }: { children: ReactNode }) {
  return (
    <AdminPublicSiteLinksContext.Provider value={true}>{children}</AdminPublicSiteLinksContext.Provider>
  );
}