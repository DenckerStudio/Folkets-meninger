import { loadGodkjenningPendingBreakdown } from '@/lib/admin/godkjenning/pending-count';

export async function loadAdminOversiktDraftSummaries() {
  return loadGodkjenningPendingBreakdown();
}