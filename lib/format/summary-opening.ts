const NB_LOCALE = 'nb-NO';

/** Kolon, tankestreker, bindestrek, punktum og komma (valgfritt mellomrom), eller linjeskift. */
const OPENING_DELIMITER =
  /(?:\s*(?:[:.,]|[\u2013\u2014-])\s*|\r?\n+)/u;

const OPENING_PATTERNS: RegExp[] = [
  /^##\s+Dagens\s+regler\s*(?:\r?\n+|$)/iu,
  new RegExp(`^Dagens\\s+regler\\s+er${OPENING_DELIMITER.source}`, 'iu'),
  new RegExp(`^Dagens\\s+regler${OPENING_DELIMITER.source}`, 'iu'),
  new RegExp(`^Dette\\s+gjelder\\s+i\\s+dag${OPENING_DELIMITER.source}`, 'iu'),
];

function capitalizeFirstNb(text: string): string {
  if (!text) return '';
  const [first, ...rest] = [...text];
  if (!first) return text;
  return first.toLocaleUpperCase(NB_LOCALE) + rest.join('');
}

/**
 * Fjerner faste åpningsfraser fra starten av en sammendragstekst (kun etter trim).
 */
export function stripFixedSummaryOpening(
  text: string | null | undefined,
): string {
  if (text == null) return '';

  let remainder = text.trim();
  if (!remainder) return '';

  let changed = true;
  while (changed) {
    changed = false;
    for (const pattern of OPENING_PATTERNS) {
      const next = remainder.replace(pattern, '');
      if (next !== remainder) {
        remainder = next.trim();
        changed = true;
        break;
      }
    }
  }

  if (!remainder) return '';

  return capitalizeFirstNb(remainder);
}