import { NextResponse } from 'next/server';
import { notFound } from 'next/navigation';
import { isAdminNyhetsbrevE2eMode } from '@/lib/admin/nyhetsbrev/e2e-mode';
import { E2E_NYHETSBREV_DRAFT } from '@/lib/admin/nyhetsbrev/e2e-fixtures';
import { e2eNyhetsbrevState } from '@/lib/admin/nyhetsbrev/e2e-state';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isAdminNyhetsbrevE2eMode()) {
    notFound();
  }
  const draft = { ...E2E_NYHETSBREV_DRAFT, updatedAt: e2eNyhetsbrevState.updatedAt };
  return NextResponse.json({
    draft,
    history: [draft],
    settings: { sendHour: 15, sendMinute: 0 },
    sendPlan: {
      scheduledAtIso: '2026-12-26T14:00:00.000Z',
      labelNb: '26. desember 2026 kl. 15:00',
      requiresConfirm: false,
      approveMode: 'same_day',
    },
  });
}