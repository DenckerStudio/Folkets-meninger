import type { StortingetSakDetail } from '@/lib/stortinget';

const VOTE_RESULT_RE =
  /\b(vedtatt med \d+ stemmer|med \d+ stemmer for og \d+ mot|\d+ mot \d+|stemmer for og \d+ mot|ikke vedtatt|ble ikke vedtatt|enstemmig|avslått)\b/i;

/** Tekst som beskriver faktisk votering — brukes i nyhetsbrev-teaser. */
export function formatStortingVoteTeaser(detail: StortingetSakDetail | null | undefined): string | null {
  if (!detail) return null;

  const candidates = [detail.kortvedtak, detail.vedtakstekst, detail.parentestekst]
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .filter(Boolean);

  for (const text of candidates) {
    if (VOTE_RESULT_RE.test(text)) {
      return text.length > 220 ? `${text.slice(0, 217)}…` : text;
    }
  }

  for (const step of detail.saksgang?.saksgang_steg_liste ?? []) {
    for (const event of step.saksgang_hendelse_liste ?? []) {
      if (event.id !== 'VOT' && event.id !== 'VEDTAK') continue;
      const label = typeof event.hendelse_tekst === 'string' ? event.hendelse_tekst.trim() : '';
      if (label && VOTE_RESULT_RE.test(label)) {
        return label.length > 220 ? `${label.slice(0, 217)}…` : label;
      }
    }
  }

  return null;
}