import {
  STEMME_PLUS_BENEFITS,
  STEMME_PLUS_MONTHLY_PRICE_NOK,
  STEMME_PLUS_NON_INFLUENCE_NOTE,
} from '@/lib/stemme-plus/constants';

/** One-line product summary — aligned with logged-in Stemme+ copy. */
export const STEMME_PLUS_PUBLIC_TAGLINE =
  'Valgfritt støttemedlemskap som gir merker, rikere varsler og chat med din egen språkmodellnøkkel.';

export function formatStemmePlusMonthlyPrice(): string {
  return `${STEMME_PLUS_MONTHLY_PRICE_NOK} kr per måned`;
}

export { STEMME_PLUS_BENEFITS, STEMME_PLUS_NON_INFLUENCE_NOTE };