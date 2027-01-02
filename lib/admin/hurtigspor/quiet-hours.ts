const OSLO = 'Europe/Oslo';

export function isQuietHoursOslo(
  nowMs: number,
  quietStartLocal: string,
  quietEndLocal: string,
): boolean {
  const parts = formatOsloHm(nowMs);
  return isTimeInQuietWindow(parts.hhmm, quietStartLocal, quietEndLocal);
}

export function nextOutsideQuietHoursOslo(
  nowMs: number,
  quietStartLocal: string,
  quietEndLocal: string,
): number {
  if (!isQuietHoursOslo(nowMs, quietStartLocal, quietEndLocal)) return nowMs;
  const { yyyy, mm, dd, hhmm } = formatOsloParts(nowMs);
  const [endH, endM] = quietEndLocal.split(':').map((v) => Number(v));
  const endIso = `${yyyy}-${mm}-${dd}T${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}:00`;
  const candidate = zonedTimeToUtcMs(endIso, OSLO);
  if (candidate > nowMs) return candidate;
  const tomorrow = new Date(nowMs + 24 * 60 * 60 * 1000);
  const tp = formatOsloParts(tomorrow.getTime());
  const nextEnd = `${tp.yyyy}-${tp.mm}-${tp.dd}T${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}:00`;
  return zonedTimeToUtcMs(nextEnd, OSLO);
}

function isTimeInQuietWindow(nowHm: string, start: string, end: string): boolean {
  if (start === end) return false;
  if (start < end) {
    return nowHm >= start && nowHm < end;
  }
  return nowHm >= start || nowHm < end;
}

function formatOsloHm(nowMs: number): { hhmm: string } {
  const p = formatOsloParts(nowMs);
  return { hhmm: `${p.hh}:${p.min}` };
}

function formatOsloParts(nowMs: number): {
  yyyy: string;
  mm: string;
  dd: string;
  hh: string;
  min: string;
  hhmm: string;
} {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: OSLO,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(new Date(nowMs)).map((p) => [p.type, p.value]));
  const yyyy = parts.year ?? '1970';
  const mm = parts.month ?? '01';
  const dd = parts.day ?? '01';
  const hh = parts.hour ?? '00';
  const min = parts.minute ?? '00';
  return { yyyy, mm, dd, hh, min, hhmm: `${hh}:${min}` };
}

function zonedTimeToUtcMs(localIsoWithoutZone: string, timeZone: string): number {
  const guess = Date.parse(`${localIsoWithoutZone}Z`);
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const target = localIsoWithoutZone.replace('T', ' ');
  for (let offsetMin = -14 * 60; offsetMin <= 14 * 60; offsetMin += 15) {
    const ms = guess + offsetMin * 60_000;
    const rendered = fmt.format(new Date(ms)).replace(',', '');
    if (rendered.startsWith(target.slice(0, 16))) return ms;
  }
  return guess;
}