import { APP_TIME_ZONE, formatNorwegianDateForDisplay, formatNorwegianDateTimeForDisplay } from '@/lib/format/date';

const FRIDAY_INDEX = 4;
const GENERATOR_HOUR = 8;
const GENERATOR_MINUTE = 0;

type OsloParts = {
  year: number;
  month: number;
  day: number;
  weekday: number;
  hour: number;
  minute: number;
};

function readOsloParts(date: Date): OsloParts {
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

/** Kartlegger kalenderdag i Oslo til et UTC-instant (middag anker). */
function osloCalendarAnchor(year: number, month: number, day: number, hour: number, minute: number): Date {
  const guess = new Date(Date.UTC(year, month - 1, day, hour - 1, minute, 0));
  for (let offsetHours = -3; offsetHours <= 3; offsetHours += 1) {
    const candidate = new Date(guess.getTime() + offsetHours * 3_600_000);
    const p = readOsloParts(candidate);
    if (
      p.year === year &&
      p.month === month &&
      p.day === day &&
      p.hour === hour &&
      p.minute === minute
    ) {
      return candidate;
    }
  }
  return guess;
}

export type NyhetsbrevWeekWindow = {
  start: Date;
  end: Date;
  label: string;
  weekKey: string;
};

function addOsloCalendarDays(
  parts: Pick<OsloParts, 'year' | 'month' | 'day'>,
  deltaDays: number,
): Pick<OsloParts, 'year' | 'month' | 'day'> {
  const anchor = osloCalendarAnchor(parts.year, parts.month, parts.day, 12, 0);
  anchor.setUTCDate(anchor.getUTCDate() + deltaDays);
  const p = readOsloParts(anchor);
  return { year: p.year, month: p.month, day: p.day };
}

function latestFridayEightBefore(now: Date): Date {
  const parts = readOsloParts(now);
  let daysSinceFriday = (parts.weekday - FRIDAY_INDEX + 7) % 7;
  if (daysSinceFriday === 0) {
    const beforeEight =
      parts.hour < GENERATOR_HOUR ||
      (parts.hour === GENERATOR_HOUR && parts.minute < GENERATOR_MINUTE);
    if (beforeEight) {
      daysSinceFriday = 7;
    }
  }
  const friday = addOsloCalendarDays(parts, -daysSinceFriday);
  return osloCalendarAnchor(
    friday.year,
    friday.month,
    friday.day,
    GENERATOR_HOUR,
    GENERATOR_MINUTE,
  );
}

export function nyhetsbrevGenerationFridayInstant(window: NyhetsbrevWeekWindow): Date {
  const startParts = readOsloParts(window.start);
  const friday = addOsloCalendarDays(
    { year: startParts.year, month: startParts.month, day: startParts.day },
    7,
  );
  return osloCalendarAnchor(friday.year, friday.month, friday.day, GENERATOR_HOUR, GENERATOR_MINUTE);
}

/** Forrige fredag 08:00 (Europe/Oslo) til `now` — brukes for ukentlig innhold. */
export function buildNyhetsbrevWeekWindow(now = new Date()): NyhetsbrevWeekWindow {
  const end = now;
  const thisFridayEight = latestFridayEightBefore(now);
  const start = new Date(thisFridayEight.getTime() - 7 * 24 * 60 * 60 * 1000);
  const startLabel = formatNorwegianDateTimeForDisplay(start);
  const endLabel = formatNorwegianDateTimeForDisplay(end);
  const label = `${startLabel}–${endLabel}`;
  const p = readOsloParts(thisFridayEight);
  const weekKey = `auto-v2:${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
  return { start, end, label, weekKey };
}

export function isInstantInNyhetsbrevWindow(instant: Date, window: Pick<NyhetsbrevWeekWindow, 'start' | 'end'>): boolean {
  const t = instant.getTime();
  return t >= window.start.getTime() && t <= window.end.getTime();
}