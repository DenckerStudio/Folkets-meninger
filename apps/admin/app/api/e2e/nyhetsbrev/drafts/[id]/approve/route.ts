import { NextResponse } from 'next/server';
import { notFound } from 'next/navigation';
import { isAdminNyhetsbrevE2eMode } from '@/lib/admin/nyhetsbrev/e2e-mode';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!isAdminNyhetsbrevE2eMode()) {
    notFound();
  }
  const body = (await request.json().catch(() => ({}))) as { confirm_late_send?: boolean };
  if (body.confirm_late_send !== true) {
    return NextResponse.json(
      {
        error: 'Bekreft sen utsendelse.',
        requiresConfirm: true,
        sendPlan: {
          scheduledAtIso: '2027-01-02T14:00:00.000Z',
          labelNb: '2. januar 2027 kl. 15:00',
          requiresConfirm: true,
          approveMode: 'next_friday',
        },
      },
      { status: 409 },
    );
  }
  return NextResponse.json({ ok: true, campaignId: 99 });
}