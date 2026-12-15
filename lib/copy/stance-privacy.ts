import { STANCE_PUBLIC_MIN_ENGAGED } from '@/lib/stances/constants';

export const STANCE_PRIVACY_BASE =
  'Holdningene dine lagres på kontoen din og vises aldri med navn.';

export const STANCE_AGGREGATE_THRESHOLD_NOTICE = `Andre ser bare samlet statistikk når minst ${STANCE_PUBLIC_MIN_ENGAGED} personer har svart.`;

/** Full forklaring når aggregat terskel er relevant (f.eks. metode/consent). */
export const STANCE_AGGREGATE_DISCLOSURE = `${STANCE_PRIVACY_BASE} ${STANCE_AGGREGATE_THRESHOLD_NOTICE}`;

export function shouldShowStanceAggregateThresholdNotice(engagedCount: number): boolean {
  return engagedCount < STANCE_PUBLIC_MIN_ENGAGED;
}

export const STANCE_PROFILE_PRIVACY_SUMMARY =
  'Holdningene dine er knyttet til kontoen din, slik at du kan se historikken din og bruke valgomaten. De er politiske meninger, og vi behandler dem bare med ditt uttrykkelige samtykke. Andre brukere ser bare anonyme sammendrag over minstegrensen. Du kan slette eller trekke samtykket under Personvern.';

export const POLL_AGGREGATE_DISCLOSURE =
  'Avstemninger telles i samlet statistikk uten navn. Tall vises først når nok har stemt.';