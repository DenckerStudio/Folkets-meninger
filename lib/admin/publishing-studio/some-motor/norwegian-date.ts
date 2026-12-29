const NB_MONTHS =
  'januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember';

export const NB_DATE_RE = new RegExp(
  `\\b(\\d{1,2})\\.\\s*(${NB_MONTHS})\\s+(\\d{4})\\b`,
  'gi',
);

export function parseNorwegianDate(day: string, monthName: string, year: string): Date | null {
  const months: Record<string, number> = {
    januar: 0,
    februar: 1,
    mars: 2,
    april: 3,
    mai: 4,
    juni: 5,
    juli: 6,
    august: 7,
    september: 8,
    oktober: 9,
    november: 10,
    desember: 11,
  };
  const m = months[monthName.toLowerCase()];
  if (m === undefined) return null;
  return new Date(Date.UTC(Number(year), m, Number(day), 12, 0, 0));
}