export type StortingetFormat = 'json' | 'xml';

export function stortingetUrl(pathname: string, query?: Record<string, string | number | boolean | undefined>): string {
  const url = new URL(`https://data.stortinget.no${pathname}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined) continue;
      url.searchParams.set(k, String(v));
    }
  }
  return url.toString();
}

function parseStortingetDotNetDateMs(dateStr: string): number | null {
  if (!dateStr) return null;
  const match = dateStr.match(/\/Date\((\d+)(?:[+-]\d+)?\)\//);
  if (match?.[1]) {
    return parseInt(match[1], 10);
  }
  const parsed = Date.parse(dateStr);
  return Number.isNaN(parsed) ? null : parsed;
}

export function parseStortingetDotNetDateToISO(dateStr: string): string {
  const ms = parseStortingetDotNetDateMs(dateStr);
  if (ms === null) {
    return dateStr;
  }
  return new Date(ms).toISOString().split('T')[0];
}

export function parseStortingetDotNetDateToTimestamptz(dateStr: string): string | null {
  const ms = parseStortingetDotNetDateMs(dateStr);
  if (ms === null) {
    return null;
  }
  return new Date(ms).toISOString();
}

export type PersonbildeStorrelse = 'stort' | 'middels' | 'lite';

export function getPersonbildeUrl(personId: string, storrelse: PersonbildeStorrelse = 'middels', erstatningsbilde = true): string {
  return stortingetUrl('/eksport/personbilde', { personid: personId, storrelse, erstatningsbilde });
}

