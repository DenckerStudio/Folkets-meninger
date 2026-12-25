import { timingSafeEqual } from 'node:crypto';
import { verifyOpsSecret } from '@/lib/ops-auth';

export type OrdVsHandlingIngestAuthResult =
  | { ok: true }
  | { ok: false; status: 401 | 503; error: string };

function safeEqual(expected: string, provided: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * n8n → fm-admin: `x-cron-secret` (CRON_SECRET) eller `x-cms-agent-key` (CMS_AGENT_API_KEY).
 */
export function verifyOrdVsHandlingIngestAuth(request: Request): OrdVsHandlingIngestAuthResult {
  const ops = verifyOpsSecret(request);
  if (ops.ok) return ops;

  const agentExpected = process.env.CMS_AGENT_API_KEY?.trim();
  if (!agentExpected) {
    return ops;
  }

  const provided =
    request.headers.get('x-cms-agent-key')?.trim() ??
    request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim();
  if (provided && safeEqual(agentExpected, provided)) {
    return { ok: true };
  }

  return { ok: false, status: 401, error: 'Unauthorized' };
}