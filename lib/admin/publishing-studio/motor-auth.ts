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

export type AdminGateResult =
  | { ok: true; userId: string }
  | { ok: false; status: number; error: string };

export type SomeMotorGenerateAuthorizeResult =
  | { ok: true; actorUserId: string | null; mode: 'agent' | 'admin' }
  | { ok: false; status: 401 | 403 | 503; error: string };

/** Samme auth-grense som POST …/some-motor/generate (uten å kjøre motoren). */
export async function authorizeSomeMotorGenerateRequest(
  request: Request,
  requireAdmin: () => Promise<AdminGateResult>,
): Promise<SomeMotorGenerateAuthorizeResult> {
  const agentAuth = verifySomeMotorAgentAuth(request);
  if (agentAuth.ok) {
    return { ok: true, actorUserId: null, mode: 'agent' };
  }

  const auth = await requireAdmin();
  if (!auth.ok) {
    const status =
      agentAuth.status === 503 ? agentAuth.status : (auth.status as 401 | 403 | 503);
    return {
      ok: false,
      status,
      error: auth.error,
    };
  }
  return { ok: true, actorUserId: auth.userId, mode: 'admin' };
}