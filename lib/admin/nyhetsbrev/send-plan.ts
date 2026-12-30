import { APP_TIME_ZONE, formatNorwegianDateTimeForDisplay } from '@/lib/format/date';
import type { NyhetsbrevApproveMode, NyhetsbrevSendPlan } from '@/lib/admin/nyhetsbrev/types';

export type NewsletterSendSettings = {
  sendHour: number;
  sendMinute: number;
};

function readOsloParts(date: Date): {
  year: number;
  month: number;
  day: number;
  weekday: number;
  hour: number;
  minute: number;
} {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number.parseInt(parts.find((p) => p.type === type)?.value ?? '0', 10);
  const weekdayLabel = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const weekdayMap: Record<string, number> = {
    Mon: 0,
    Tue: 1,
    Wed: 2,
    Thu: 3,
    Fri: 4,
    Sat: 5,
    Sun: 6,
  };
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    weekday: weekdayMap[weekdayLabel] ?? 0,
    hour: read('hour'),
    minute: read('minute'),
  };
}

function osloInstant(year: number, month: number, day: number, hour: number, minute: number): Date {
  const guess = new Date(Date.UTC(year, month - 1, day, hour - 1, minute, 0));
  for (let offsetHours = -3; offsetHours <= 3; offsetHours += 1) {
    const candidate = new Date(guess.getTime() + offsetHours * 3_600_000);
    const p = readOsloParts(candidate);
    if (p.year === year && p.month === month && p.day === day && p.hour === hour && p.minute === minute) {
      return candidate;
    }
  }
  return guess;
}

function addOsloDays(date: Date, days: number): { year: number; month: number; day: number } {
  const anchor = new Date(date.getTime());
  anchor.setUTCDate(anchor.getUTCDate() + days);
  const p = readOsloParts(anchor);
  return { year: p.year, month: p.month, day: p.day };
}

function nextFridayFrom(parts: { year: number; month: number; day: number; weekday: number }): {
  year: number;
  month: number;
  day: number;
} {
  const daysUntilFriday = (4 - parts.weekday + 7) % 7 || 7;
  return addOsloDays(osloInstant(parts.year, parts.month, parts.day, 12, 0), daysUntilFriday);
}

export function planNyhetsbrevSendAt(
  now = new Date(),
  settings: NewsletterSendSettings,
): NyhetsbrevSendPlan {
  const parts = readOsloParts(now);
  const todaySend = osloInstant(parts.year, parts.month, parts.day, settings.sendHour, settings.sendMinute);
  const beforeSlot = now.getTime() < todaySend.getTime();

  if (beforeSlot) {
    return {
      scheduledAtIso: todaySend.toISOString(),
      labelNb: formatNorwegianDateTimeForDisplay(todaySend),
      requiresConfirm: false,
      approveMode: 'same_day',
    };
  }

  const nextFriday = nextFridayFrom(parts);
  const nextSend = osloInstant(
    nextFriday.year,
    nextFriday.month,
    nextFriday.day,
    settings.sendHour,
    settings.sendMinute,
  );

  return {
    scheduledAtIso: nextSend.toISOString(),
    labelNb: formatNorwegianDateTimeForDisplay(nextSend),
    requiresConfirm: true,
    approveMode: 'next_friday',
  };
}