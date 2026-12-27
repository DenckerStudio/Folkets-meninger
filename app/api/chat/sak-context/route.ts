import { blockIfAiChatDisabled } from '@/lib/chat/server-guard';
import { runSakContextRetrieve } from '@/lib/chat/sak-context';
import { checkRateLimit } from '@/lib/rate-limit';
import { requirePremiumFeatureAccess } from '@/lib/stemme-plus/entitlement';
import { trustedClientIp } from '@/lib/trusted-client-ip';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const chatOff = blockIfAiChatDisabled();
  if (chatOff) return chatOff;

  const gate = await requirePremiumFeatureAccess();
  if (!gate.ok) {
    return Response.json({ error: gate.error }, { status: gate.status });
  }

  const ipRate = await checkRateLimit(
    `chat-sak-context:ip:${trustedClientIp(request)}`,
    20,
    60_000,
  );
  if (!ipRate.ok) {
    return Response.json(
      { error: 'For mange forespørsler. Prøv igjen om litt.' },
      { status: 429, headers: { 'Retry-After': String(ipRate.retryAfterSeconds) } },
    );
  }

  const userRate = await checkRateLimit(`chat-sak-context:user:${gate.userId}`, 20, 60_000);
  if (!userRate.ok) {
    return Response.json(
      { error: 'Du sender for mange forespørsler. Vent litt.' },
      { status: 429, headers: { 'Retry-After': String(userRate.retryAfterSeconds) } },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }

  const issueId = typeof body.issueId === 'string' ? body.issueId : '';
  const query = typeof body.query === 'string' ? body.query : '';
  const result = await runSakContextRetrieve({ issueId, query });
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 400 });
  }

  return Response.json(result.result);
}
