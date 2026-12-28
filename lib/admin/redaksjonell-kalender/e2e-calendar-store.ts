const scheduleByItemId = new Map<string, string>();

export function e2eResetCalendarSchedules(): void {
  scheduleByItemId.clear();
}

export function e2eSetCalendarItemSchedule(itemId: string, calendarAt: string): void {
  scheduleByItemId.set(itemId.trim(), calendarAt);
}

export function e2eGetCalendarItemSchedule(itemId: string): string | null {
  return scheduleByItemId.get(itemId.trim()) ?? null;
}

export const E2E_CALENDAR_FIXTURE_ITEMS = [
  {
    id: 'some:local:e2e-cal-1',
    channel: 'some' as const,
    status: 'planlagt' as const,
    title: 'E2E SoMe-utkast (planlagt)',
    calendarAt: '2026-06-15T06:00:00.000Z',
    reviewHref: '/dashboard/admin/godkjenning?type=blogg-redaksjon',
    reviewHrefExternal: false,
    subtitle: 'Kan flyttes i sidepanelet',
  },
];