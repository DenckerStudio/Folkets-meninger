import { STEMME_PLUS_SUBSCRIPTION_MIN_NOK } from '@/lib/stemme-plus/amount-nok';
import {
  STEMME_PLUS_BENEFITS,
  STEMME_PLUS_MONTHLY_PRICE_NOK,
  STEMME_PLUS_NON_INFLUENCE_NOTE,
} from '@/lib/stemme-plus/constants';

/** One-line product summary — aligned with logged-in Stemme+ copy. */
export const STEMME_PLUS_PUBLIC_TAGLINE =
  'Valgfritt støttemedlemskap som gir merker, rikere varsler og chat med din egen språkmodellnøkkel.';

export function formatStemmePlusMonthlyPrice(): string {
  return `fra ${STEMME_PLUS_SUBSCRIPTION_MIN_NOK} kr per måned (anbefalt ${STEMME_PLUS_MONTHLY_PRICE_NOK} kr)`;
}

export { STEMME_PLUS_BENEFITS, STEMME_PLUS_NON_INFLUENCE_NOTE };