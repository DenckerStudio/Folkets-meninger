import { MIN_PUBLIC_AGGREGATE_N } from '@/lib/public-aggregate/constants';

/** Synlig forbehold på /dashboard/innsikt — ikke-representativt utvalg. */
export const INNSIKT_NON_REPRESENTATIVE_DISCLAIMER =
  'Tallene viser anonyme aggregater fra brukere som selv har valgt å delta på Folkets Meninger. ' +
  'Det er ikke et representativt utvalg av befolkningen og ingen offisiell meningsmåling. ' +
  `Små grupper skjules når det er færre enn ${MIN_PUBLIC_AGGREGATE_N} stemmer eller holdninger i en kategori.`;