import { verifyOrdVsHandlingIngestAuth } from '@/lib/admin/ord-vs-handling/ingest-auth';

export type SomeMotorAuthResult =
  | { ok: true; mode: 'admin' | 'agent' }
  | { ok: false; status: 401 | 403 | 503; error: string };

/**
 * n8n / cron: `x-cron-secret` (CRON_SECRET) eller `x-cms-agent-key` (CMS_AGENT_API_KEY).
 * Manuell kjøring i studio: vanlig admin-session via `requireAdmin`.
 */
export function verifySomeMotorAgentAuth(request: Request): SomeMotorAuthResult {
  const ops = verifyOrdVsHandlingIngestAuth(request);
  if (ops.ok) {
    return { ok: true, mode: 'agent' };
  }
  if (ops.status === 503) {
    return ops;
  }
  return { ok: false, status: 401, error: 'Unauthorized' };
}