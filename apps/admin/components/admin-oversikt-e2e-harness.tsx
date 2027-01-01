'use client';
import { AdminE2eShell } from '@/admin-components/admin-e2e-shell';
import { AdminOversiktClient } from '../app/dashboard/admin/admin-oversikt-client';

/** Explicit E2E-only namespace; this harness never fetches actual overview or recommendations. */
export function AdminOversiktE2eHarness(){
  return <AdminE2eShell><div data-testid="admin-oversikt-e2e"><AdminOversiktClient fixture/></div></AdminE2eShell>;
}
