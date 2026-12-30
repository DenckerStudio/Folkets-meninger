import { APP_TIME_ZONE, formatNorwegianDateTimeForDisplay } from '@/lib/format/date';
import type { NyhetsbrevSendPlan } from '@/lib/admin/nyhetsbrev/types';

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

/** Neste fremtidige fredag kl. sendetid (Europe/Oslo), med utgangspunkt i utkastets genereringsfredag. */
export function nextFutureNyhetsbrevSendInstant(
  now: Date,
  settings: NewsletterSendSettings,
  draftGenerationFriday: Date,
): Date {
  const fridayParts = readOsloParts(draftGenerationFriday);
  let cursor = {
    year: fridayParts.year,
    month: fridayParts.month,
    day: fridayParts.day,
  };

  for (let week = 0; week < 520; week += 1) {
    const candidate = osloInstant(
      cursor.year,
      cursor.month,
      cursor.day,
      settings.sendHour,
      settings.sendMinute,
    );
    if (candidate.getTime() > now.getTime()) {
      return candidate;
    }
    cursor = addOsloDays(cursor, 7);
  }

  const fallback = addOsloDays(cursor, 7);
  return osloInstant(
    fallback.year,
    fallback.month,
    fallback.day,
    settings.sendHour,
    settings.sendMinute,
  );
}

/**
 * Planlegger sending for utkastets genereringsfredag (Europe/Oslo).
 * Velger alltid første fremtidige sendetidspunkt — aldri et tidspunkt i fortiden.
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

  const sendAt = nextFutureNyhetsbrevSendInstant(now, settings, draftGenerationFriday);
  const sameSlot =
    sendAt.getTime() === draftFridaySend.getTime() && sendAt.getTime() > now.getTime();

  return {
    scheduledAtIso: sendAt.toISOString(),
    labelNb: formatNorwegianDateTimeForDisplay(sendAt),
    requiresConfirm: !sameSlot,
    approveMode: sameSlot ? 'same_day' : 'next_friday',
  };
}

export function isNyhetsbrevSendAtInFuture(scheduledAtIso: string, now = new Date()): boolean {
  const t = new Date(scheduledAtIso).getTime();
  return Number.isFinite(t) && t > now.getTime();
}

export function validateNyhetsbrevSendPlanBeforeListmonk(
  sendPlan: NyhetsbrevSendPlan,
  confirmLateSend: boolean,
  now = new Date(),
):
  | { ok: true }
  | { ok: false; error: string; status: number; requiresConfirm?: boolean; sendPlan?: NyhetsbrevSendPlan } {
  if (sendPlan.requiresConfirm && !confirmLateSend) {
    return {
      ok: false,
      error: 'Bekreft sen utsendelse.',
      status: 409,
      requiresConfirm: true,
      sendPlan,
    };
  }
  if (!isNyhetsbrevSendAtInFuture(sendPlan.scheduledAtIso, now)) {
    return {
      ok: false,
      error: 'Beregnet sendetidspunkt er i fortiden. Bekreft neste fredag eller velg et fremtidig tidspunkt.',
      status: 409,
    };
  }
  return { ok: true };
}