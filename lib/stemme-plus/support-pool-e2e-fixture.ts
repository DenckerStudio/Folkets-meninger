import type { ActiveSupportPool } from '@/lib/stemme-plus/support-pool-types';

/** Kun for Playwright / manuelle skjermbilder når FM_SUPPORT_POOL_E2E_FIXTURE=1 på serveren. */
export const SUPPORT_POOL_E2E_FIXTURE_POOL: ActiveSupportPool = {
  goal_id: 'e2e-fixture-support-goal',
  title: 'Oppgradering av sikkerhet & driftskostnader',
  description: null,
  target_amount_nok: 5000,
  period_start: '2027-01-01T00:00:00.000Z',
  period_end: null,
  raised_nok: 0,
  percent: 0,
  remaining_nok: 5000,
};

export function isSupportPoolE2eFixtureEnabled(): boolean {
  const raw = process.env.FM_SUPPORT_POOL_E2E_FIXTURE?.trim().toLowerCase();
  return raw === '1' || raw === 'true' || raw === 'yes';
}