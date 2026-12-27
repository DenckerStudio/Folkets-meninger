import { APP_TIME_ZONE, formatLongDate, osloCalendarDayNumber } from '@/lib/format/date';

/** Kalenderdag i Oslo én måned etter mottaksdato (svarfrist for personvernhenvendelser). */
export function personvernResponseDeadlineDayNumber(createdAt: string): number | null {
  const received = new Date(createdAt);
  if (Number.isNaN(received.getTime())) return null;

  const receivedKey = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(received);
  const [year, month, day] = receivedKey.split('-').map((part) => Number.parseInt(part, 10));
  if (!year || !month || !day) return null;

  const deadlineUtc = new Date(Date.UTC(year, month - 1 + 1, day, 12, 0, 0));
  return osloCalendarDayNumber(deadlineUtc);
}

export function personvernResponseDeadlineLabel(createdAt: string): string | null {
  const dayNum = personvernResponseDeadlineDayNumber(createdAt);
  if (dayNum === null) return null;
  const approx = new Date(dayNum * 86_400_000);
  const label = formatLongDate(approx);
  return label || null;
}

export function isPersonvernResponseOverdue(
  createdAt: string,
  now: Date = new Date(),
  answered: boolean,
): boolean {
  if (answered) return false;
  const deadlineDay = personvernResponseDeadlineDayNumber(createdAt);
  if (deadlineDay === null) return false;
  return osloCalendarDayNumber(now) > deadlineDay;
}

/** Kalenderdager til svarfrist (negativ = fristen er passert). */
export function personvernDaysUntilDeadline(
  createdAt: string,
  now: Date = new Date(),
): number | null {
  const deadlineDay = personvernResponseDeadlineDayNumber(createdAt);
  if (deadlineDay === null) return null;
  return deadlineDay - osloCalendarDayNumber(now);
}

export function isPersonvernDeadlineApproaching(
  createdAt: string,
  now: Date = new Date(),
  answered: boolean,
  withinDays = 7,
): boolean {
  if (answered) return false;
  const daysLeft = personvernDaysUntilDeadline(createdAt, now);
  if (daysLeft === null) return false;
  return daysLeft >= 0 && daysLeft <= withinDays;
}