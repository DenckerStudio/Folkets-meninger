import { NextResponse } from 'next/server';
import {
  E2E_CALENDAR_FIXTURE_ITEMS,
  e2eGetCalendarItemSchedule,
} from '@/lib/admin/redaksjonell-kalender/e2e-calendar-store';
import type { EditorialCalendarApiResponse } from '@/lib/admin/redaksjonell-kalender/types';
import { requireE2eModernization2cApi } from '@/lib/admin/modernization-2c/e2e-api-guard';

export const dynamic = 'force-dynamic';

export async function GET() {
  const guard = requireE2eModernization2cApi();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const items = E2E_CALENDAR_FIXTURE_ITEMS.map((item) => {
    const override = e2eGetCalendarItemSchedule(item.id);
    return override ? { ...item, calendarAt: override, status: 'planlagt' as const } : item;
  });

  const payload: EditorialCalendarApiResponse = {
    items,
    unscheduledItems: [],
    channels: {
      blogg: { state: 'ok' },
      nyhetsbrev: { state: 'not_configured', message: 'E2E' },
      some: { state: 'ok' },
    },
    fetchedAt: new Date().toISOString(),
  };
  return NextResponse.json(payload);
}