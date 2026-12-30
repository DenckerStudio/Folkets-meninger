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

function addOsloDays(parts: { year: number; month: number; day: number }, days: number): {
  year: number;
  month: number;
  day: number;
} {
  const anchor = osloInstant(parts.year, parts.month, parts.day, 12, 0);
  anchor.setUTCDate(anchor.getUTCDate() + days);
  const p = readOsloParts(anchor);
  return { year: p.year, month: p.month, day: p.day };
}

/**
 * Planlegger sending for utkastets genereringsfredag (Europe/Oslo).
 * Etter fredagsslottet samme uke kreves bekreftelse → neste fredag kl. sendetid.
 */
export function planNyhetsbrevSendAt(
  now = new Date(),
  settings: NewsletterSendSettings,
  draftGenerationFriday: Date,
): NyhetsbrevSendPlan {
  const fridayParts = readOsloParts(draftGenerationFriday);
  const draftFridaySend = osloInstant(
    fridayParts.year,
    fridayParts.month,
    fridayParts.day,
    settings.sendHour,
    settings.sendMinute,
  );

  if (now.getTime() <= draftFridaySend.getTime()) {
    return {
      scheduledAtIso: draftFridaySend.toISOString(),
      labelNb: formatNorwegianDateTimeForDisplay(draftFridaySend),
      requiresConfirm: false,
      approveMode: 'same_day',
    };
  }

  const nextFriday = addOsloDays(
    { year: fridayParts.year, month: fridayParts.month, day: fridayParts.day },
    7,
  );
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