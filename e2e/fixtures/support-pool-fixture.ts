import type { ActiveSupportPool } from '@/lib/stemme-plus/support-pool-types';

const E2E_FIXTURE_TITLE = 'Oppgradering av sikkerhet & driftskostnader';

/** Fremtidig period_start slik at «Innsamlingen starter» forblir sann i Playwright. */
export function buildSupportPoolE2eFixturePool(reference = new Date()): ActiveSupportPool {
  const start = new Date(reference);
  start.setUTCDate(start.getUTCDate() + 90);
  start.setUTCHours(0, 0, 0, 0);

  return {
    goal_id: 'e2e-fixture-support-goal',
    title: E2E_FIXTURE_TITLE,
    description: null,
    target_amount_nok: 5000,
    period_start: start.toISOString(),
    period_end: null,
    raised_nok: 0,
    percent: 0,
    remaining_nok: 5000,
  };
}