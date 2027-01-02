'use client';

import AdminDatakilderIndeksClient from '../app/dashboard/admin/data/datakilder-indeks/admin-datakilder-indeks-client';
import {
  adminDatakilderIndeksE2eEmbeddings,
  adminDatakilderIndeksE2eKilder,
} from '@/lib/admin/datakilder-indeks/e2e-fixtures';
import { resolveAdminDatakilderIndeksTabId } from '@/lib/admin/datakilder-indeks/navigation';

type Props = {
  fane?: string | null;
  unavailable?: boolean;
};

/** fm-admin-skall for Playwright (kun FM_ADMIN_DATAKILDER_INDEKS_E2E=1). */
export function AdminDatakilderIndeksE2eHarness({ fane, unavailable = false }: Props) {
  return (
    <div data-testid="admin-datakilder-indeks-e2e">
      <AdminDatakilderIndeksClient
        initialTab={resolveAdminDatakilderIndeksTabId(fane)}
        initialKilder={unavailable ? { ...adminDatakilderIndeksE2eKilder, ready: false, generatedAt: null } : adminDatakilderIndeksE2eKilder}
        initialEmbeddings={unavailable ? { ...adminDatakilderIndeksE2eEmbeddings, ready: false, generatedAt: null } : adminDatakilderIndeksE2eEmbeddings}
        apiBasePath="/api/e2e/datakilder-indeks"
        pageBasePath="/e2e/admin-datakilder-indeks"
      />
    </div>
  );
}