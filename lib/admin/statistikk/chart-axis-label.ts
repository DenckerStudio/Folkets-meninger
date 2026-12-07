/**
 * Ren visningslogikk for admin-statistikkdiagram (smale skjermer).
 * Holdes utenfor lib/admin/analytics for å unngå kryss med plattform-API.
 */

/** Kortere akse-etikett uten å endre underliggende serie-data. */
export function compactChartAxisLabel(label: string): string {
  const trimmed = label.trim();
  if (trimmed.length <= 6) {
    return trimmed;
  }

  const dayMonth = /^(\d{1,2})\.\s*([^\s]+)/.exec(trimmed);
  if (dayMonth) {
    const day = dayMonth[1];
    const month = dayMonth[2].replace(/\.$/, '').slice(0, 3);
    return `${day}. ${month}`;
  }

  if (trimmed.length <= 9) {
    return trimmed;
  }

  return `${trimmed.slice(0, 8)}…`;
}

/** Færre tick på smale skjermer — ca. fire etiketter på aksen. */
export function chartXAxisTickInterval(
  pointCount: number,
  compact: boolean,
): number | 'preserveStartEnd' {
  if (!compact || pointCount <= 7) {
    return 'preserveStartEnd';
  }
  const step = Math.ceil(pointCount / 4);
  return Math.max(1, step - 1);
}