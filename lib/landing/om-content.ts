import { STANCE_AGGREGATE_DISCLOSURE } from '@/lib/copy/stance-privacy';
import { pollBallotAltTextPhrase, pollBallotRunningTextPhrase } from '@/lib/polls/ballot-buttons';
import { STEMME_PLUS_BENEFITS, STEMME_PLUS_NON_INFLUENCE_NOTE } from '@/lib/stemme-plus/constants';
import { formatStemmePlusMonthlyPrice } from '@/lib/stemme-plus/public-page';
import { TRUST_HOSTING_SUMMARY } from '@/lib/trust/subprocessors';
import { routes } from '@/lib/routes';

/** Stortinget open data base — used across lib/stortinget-*.ts */
export const STORTINGET_DATA_API = 'https://data.stortinget.no';

export const OM_INTRO =
  'Folkets Meninger lar deg følge saker fra Stortinget, si din mening, og sammenligne med faktiske voteringer — uten å være en offisiell meningsmåling for hele Norge.';

export const OM_WHY_POINTS = [
  {
    title: 'Følg Stortinget',
    body:
      'Saker, dokumenter og høringer hentes fra Stortingets åpne API. Du kan lese kildene og åpne saken på stortinget.no.',
  },
  {
    title: 'Si din mening',
    body:
      `Innloggede brukere kan markere holdning på saker, stemme ${pollBallotRunningTextPhrase()} i avstemninger og skrive strukturerte meninger i Folkets meninger.`,
  },
  {
    title: 'Sammenlign med vedtak',
    body:
      'På sakssider kan du sammenligne hva brukere i appen har stemt med Stortingets vedtak når voteringer finnes og nok har deltatt. Tallene er samlet og uten navn.',
  },
] as const;

export const OM_PROCESS_STEPS = [
  {
    title: 'Utforsk saker',
    body: 'Se aktuelle og behandlede saker på Utforsk og åpne sakssider med dokumenter og AI-sammendrag når det finnes.',
  },
  {
    title: 'Stem og skriv',
    body: `Logg inn for å markere holdning på saker, delta i avstemninger og publisere meninger. ${STANCE_AGGREGATE_DISCLOSURE}`,
  },
  {
    title: 'Høringer',
    body: 'Se Stortingets høringer i appen og skriv kommentarer lokalt — de sendes ikke automatisk til Stortinget.',
  },
  {
    title: 'Avstemninger',
    body: `${pollBallotAltTextPhrase()}-avstemninger på Utforsk knyttet til saker fra Stortinget. Du må være innlogget for å stemme.`,
  },
  {
    title: 'Valgomat 2.0',
    body: 'På Min side kan du markere holdninger og se partimatch basert på det du har stemt, der vi har partidata i appen.',
  },
] as const;

export const OM_DATA_SOURCES = [
  {
    label: 'Saker og voteringer',
    href: `${STORTINGET_DATA_API}/eksport/saker?format=json`,
    note: 'Sakslister og detaljer hentes fra Stortingets åpne API og holdes oppdatert i appen.',
  },
  {
    label: 'Høringer',
    href: `${STORTINGET_DATA_API}/eksport/horinger?format=json`,
    note: 'Høringer hentes fra Stortingets åpne API og oppdateres jevnlig.',
  },
  {
    label: 'Offisielle dokumenter',
    href: 'https://www.stortinget.no/no/Saker-og-publikasjoner/',
    note: 'Lenker og dokumentvisning der Stortinget publiserer dem.',
  },
] as const;

export const OM_RESPONSIBLE_SHORT =
  'Mathias Dencker er ansvarlig for Folkets Meninger. Tjenesten er ikke knyttet til Regjeringen eller Stortinget.';

export const OM_MODELS_PUBLIC_INTRO =
  'Vi bruker språkmodeller som kjører på egne servere i Norge til å lage korte sammendrag av saker og til å finne relevante dokumenter i sakens dokumenter.';

export const OM_MODELS_PUBLIC_FOLLOWUP =
  'Sammendragene er tydelig merket i appen og lenker til kildene på stortinget.no. Konsekvens-teksten på sakssider bygger på dokumentutdrag og lagrede sammendrag — uten å spørre en språkmodell på nytt.';

export const OM_HOSTING_PUBLIC_DETAIL =
  'Holdninger og avstemninger lagres på kontoen din. Offentlige tall er bare anonyme aggregater. Du kan be om innsyn og sletting via innspill-skjemaet eller under Min side.';

const stemmePlusPriceLabel = formatStemmePlusMonthlyPrice();

export const OM_FAQ = [
  {
    id: 'representativitet',
    question: 'Er tallene representative for hele Norge?',
    answer:
      'Nei. Statistikken viser hva brukere av Folkets Meninger har stemt og skrevet — ikke et representativt utvalg av befolkningen. Vi merker aggregater som ikke-representative og viser antall stemmer der det er relevant.',
  },
  {
    id: 'noytralitet',
    question: 'Er appen nøytral og uavhengig?',
    answer:
      'Vi er ikke knyttet til Regjeringen eller Stortinget. Saksdata og komitéinnstillinger kommer fra Stortingets åpne kilder og vises med nøytral merking. AI-sammendrag er tydelig merket og kan rapporteres som skjevhet via innspill.',
  },
  {
    id: 'hvem',
    question: 'Hvem står bak Folkets Meninger?',
    answer: `${OM_RESPONSIBLE_SHORT} Ta kontakt via innspill-siden (${routes.innspill}) om du lurer på noe.`,
  },
  {
    id: 'finansiering',
    question: 'Hvordan finansieres dette?',
    answer: `Grunnfunksjonene er gratis. Valgfritt Stemme+ (${stemmePlusPriceLabel}) gir støttemerke, rikere varsler og chat med din egen språkmodellnøkkel. ${STEMME_PLUS_NON_INFLUENCE_NOTE}`,
  },
] as const;

export const OM_FREE_FEATURES = [
  'Les saker, dokumenter og høringer',
  'Stem på saker og avstemninger (innlogging)',
  'Folkets meninger og offentlig statistikk — med tydelig merking når tallene ikke er representative',
] as const;

export const OM_STEMME_PLUS_FEATURES = [...STEMME_PLUS_BENEFITS] as const;

export const OM_PRIVACY_SNIPPET = TRUST_HOSTING_SUMMARY;

export const OM_LINKS = {
  personvern: routes.personvern,
  omAi: routes.omAi,
  omMetode: routes.omMetode,
  innspill: routes.innspill,
  blogg: routes.blogg,
} as const;
