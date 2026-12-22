import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { dispatchNotification } from '@/lib/notifications';
import { parseOpsNotificationBody } from '@/lib/ops/notifications-schema';
import { verifyOpsSecret } from '@/lib/ops-auth';

export const dynamic = 'force-dynamic';

/**
 * Secured ingress for n8n / cron: create in-app notifications (optional e-mail via existing prefs).
 */
export async function POST(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const parsed = parseOpsNotificationBody(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { input } = parsed;
  const result = await dispatchNotification({
    userId: input.userId,
    type: input.type,
    channel: input.channel,
    title: input.title,
    body: input.body,
    url: input.url,
    data: input.data,
    delivery: input.delivery,
    origin: input.origin,
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    id: result.id,
    emailSent: result.emailSent,
    emailSkippedReason: result.emailSkippedReason ?? null,
  });
}