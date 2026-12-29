'use client';

import type { ReactNode } from 'react';
import { AdminAppShell } from '@/admin-components/admin-app-shell';

/** Felles admin-skall for E2E og skjermbilde-harness (uten innlogging). */
export function AdminE2eShell({ children }: { children: ReactNode }) {
  return (
    <AdminAppShell
      cmsLink={null}
      trailing={null}
      navBadgeCounts={{
        godkjenning_pending: 3,
        henvendelser_ny: 2,
      }}
    >
      {children}
    </AdminAppShell>
  );
}