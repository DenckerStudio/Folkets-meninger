import { loadAdminOversiktDraftSummaries } from '@/lib/admin/oversikt/drafts';
import { loadAdminOversiktPersonvernAlerts } from '@/lib/admin/oversikt/personvern';
import type { AdminOversiktPayload } from '@/lib/admin/oversikt/types';
import { loadAdminOversiktVoteActivity } from '@/lib/admin/oversikt/votes';
import { loadSystemHealthSnapshot } from '@/lib/admin/system-health/aggregate';
import { loadSystemHealthRybbit } from '@/lib/admin/system-health/rybbit';

export async function loadAdminOversiktPayload(): Promise<AdminOversiktPayload> {
  const [drafts, personvern, votes, health, rybbit24, rybbit7d] = await Promise.all([
    loadAdminOversiktDraftSummaries(),
    loadAdminOversiktPersonvernAlerts(),
    loadAdminOversiktVoteActivity(),
    loadSystemHealthSnapshot({ rybbitPeriodHours: 24 }),
    loadSystemHealthRybbit(24),
    loadSystemHealthRybbit(168),
  ]);

  return {
    updatedAt: new Date().toISOString(),
    drafts,
    health,
    rybbit: {
      last24Hours: rybbit24,
      last7Days: rybbit7d,
    },
    votes,
    personvern,
  };
}