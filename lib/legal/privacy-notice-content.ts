import { MIN_ACCOUNT_AGE_YEARS } from '@/lib/legal/account-age';
import { MIN_PUBLIC_AGGREGATE_N } from '@/lib/public-aggregate/constants';

export const PRIVACY_NOTICE_UPDATED = '30. desember 2026';

export const PRIVACY_PROCESSING_TABLE = [
  {
    purpose: 'Opprette og drifte kontoen din',
    data: 'Navn, e-post, passord (kryptert), eventuell Google-ID, eventuelt telefonnummer',
    legalBasis: 'Avtale (GDPR art. 6(1)(b))',
    retention: 'Til du sletter kontoen',
  },
  {
    purpose: 'Tilbakemeldingsundersøkelser (korte spørreundersøkelser og inline tilbakemelding)',
    data:
      'Svar du velger å sende, historikk for om undersøkelser er vist i nettleseren, og vanlig nettlesermetadata (for eksempel side-URL og user agent) via vårt eget undersøkelsesverktøy (Formbricks) på vår server i Norge. Vi sender ikke bruker-ID, e-post eller kobling til konto',
    legalBasis: 'Samtykke (art. 6(1)(a))',
    retention:
      'Enkeltstående svar slettes senest etter 12 måneder; vi bruker utelukkende aggregert innsikt i drift',
  },
  {
    purpose: 'Anonym besøksstatistikk (drift og forbedring)',
    data:
      'Aggregert sidebruk (sti uten søkestreng), henvisning/kanal, anonymiserte besøksstrømmer (funneler) og tekniske feilkoder — via egen analyse, self-hostet Umami og self-hostet Rybbit på våre servere i Norge, uten tredjeparts annonsenettverk og uten analyse-informasjonskapsler. Session replay i Rybbit maskerer automatisk skjemafelt, stemmer, holdninger, valgomat og meninger før opptak. Vi måler ikke innlogging, Min side eller andre sider med persondata eller id-er i URL-en der det er praktisk',
    legalBasis: 'Berettiget interesse (art. 6(1)(f))',
    retention: 'Inntil 365 dager, deretter slettes råhendelser',
  },
  {
    purpose: 'Lagre holdninger, stemmer og valgomat',
    data: 'Holdning per sak, stemmer i avstemninger, emneprofil',
    legalBasis: 'Uttrykkelig samtykke (art. 9(2)(a) og 6(1)(a))',
    retention: 'Til du trekker samtykket eller sletter kontoen',
  },
  {
    purpose: 'Publisere meninger og innspill med navn',
    data: 'Navn, tekst, standpunkt',
    legalBasis: 'Samtykke / du har selv offentliggjort (art. 9(2)(a)/(e))',
    retention: 'Til du sletter innlegget eller kontoen',
  },
  {
    purpose: 'Fylkesstatistikk i avstemninger',
    data: 'Fylke (selvvalgt)',
    legalBasis: 'Samtykke (art. 6(1)(a))',
    retention: 'Til du endrer eller sletter',
  },
  {
    purpose: 'Personalisering på kontoen (temaer, kunnskapsnivå, formål)',
    data: 'Valgte temaer, skala 1–5 for politisk kunnskap, hva du vil bruke tjenesten til',
    legalBasis: 'Samtykke (art. 6(1)(a)) — kan trekkes tilbake',
    retention: 'Til du sletter svarene, endrer dem eller sletter kontoen',
  },
  {
    purpose: 'Anonym registreringsstatistikk (ikke koblet til identitet)',
    data:
      'Valgfrie svar om hvordan du fant oss (evt. fritekst), fylke og aldersgruppe — lagres uten bruker-ID, e-post eller IP, kun med måned-bucket',
    legalBasis: 'Samtykke (art. 6(1)(a)) ved frivillig innsending',
    retention: 'Som aggregerte tall; enkeltinnslag kan ikke hentes tilbake per bruker',
  },
  {
    purpose: 'Varsler på e-post',
    data: 'E-post, preferanser, saker du følger',
    legalBasis: 'Avtale / samtykke for markedsføring i digest',
    retention: 'Til du skrur av eller sletter kontoen',
  },
  {
    purpose: 'Stemme+ og betaling',
    data: 'Stripe kunde-ID, abonnementsstatus',
    legalBasis: 'Avtale (art. 6(1)(b)); regnskapsplikt (art. 6(1)(c))',
    retention: 'Abonnementsdata til du avslutter; regnskapsdata etter bokføringsloven',
  },
  {
    purpose: 'AI-chat med egen nøkkel (BYOK)',
    data: 'Kryptert API-nøkkel, meldinger, holdninger hvis du samtykker og ber om det',
    legalBasis: 'Avtale + uttrykkelig samtykke for holdningsdata',
    retention: 'Nøkkel til du sletter den; samtaler lagres i nettleseren din',
  },
  {
    purpose: 'Sikkerhet og misbruk',
    data: 'IP (midlertidig), serverlogger, user agent ved tilbakemelding',
    legalBasis: 'Berettiget interesse (art. 6(1)(f))',
    retention: 'Kortvarig i driftslogger (konfigureres på server)',
  },
  {
    purpose: 'Offentlige aggregerte menings-/avstemningstall',
    data: `Aggregater (minst ${MIN_PUBLIC_AGGREGATE_N} svar der det gjelder)`,
    legalBasis: 'Ikke personopplysninger etter aggregering',
    retention: 'Løpende aggregater',
  },
] as const;

export const PRIVACY_RECIPIENTS_INTRO =
  'Vi bruker databehandlere der det er nødvendig. Nettstedet og databasen driftes på våre egne servere i Norge. Betaling (Stripe), innlogging (Google) og eventuelle BYOK-leverandører du velger kan behandle personopplysninger utenfor Norge.';

export const PRIVACY_TRANSFERS =
  'Overføring utenfor EU/EØS kan skje til Stripe, Google og andre BYOK-leverandører du velger (for eksempel OpenAI, Anthropic eller xAI). Overføringen bygger på EU–US Data Privacy Framework der leverandøren er sertifisert, ellers standardavtaler (art. 46).';

export const PRIVACY_RIGHTS =
  'Du har rett til innsyn, retting, sletting, begrensning, dataportabilitet og til å protestere mot behandling basert på berettiget interesse. Du kan når som helst trekke tilbake samtykke uten at det påvirker lovligheten av behandlingen før tilbaketrekkingen. Du kan slette hele kontoen selv under Min side → Personvern. Der kan du også styre samtykke og sletting av holdningsdata, eller kontakte oss. Vi svarer innen én måned.';

export const PRIVACY_COMPLAINT =
  'Du kan klage til Datatilsynet dersom du mener at behandlingen av dine personopplysninger er i strid med personvernregelverket.';

export const PRIVACY_COOKIES =
  'Vi bruker informasjonskapsler som er nødvendige for innlogging, og lokal lagring for tema, omvisning, utkast, konsekvenskalkulator, valg om tilbakemeldingsundersøkelser og chat-samtaler i nettleseren. Tilbakemeldingsverktøyet Formbricks startes bare når du har samtykket. Besøksstatistikk med Umami og Rybbit er cookieless for analyse (ingen analysekapsler eller persistente identifikatorer fra disse tjenestene) og kjører på våre egne servere i Norge — ikke hos Google Analytics eller annonseplattformer. Umami lagrer ikke IP-adresser og identifiserer ikke enkeltpersoner. Rybbit kan bruke session replay med streng masking av politisk innhold, tilbakemeldingsundersøkelser og skjemafelt (se avsnittet om Rybbit under).';

/** Formbricks (tilbakemeldingsundersøkelser) — kort avsnitt på personvernsiden. */
export const PRIVACY_FORMBRICKS_SURVEYS =
  'Når du samtykker, kan vi vise korte tilbakemeldingsundersøkelser og små skjema på siden (for eksempel etter at du har lest en bloggartikkel eller brukt tverrsøk). Undersøkelsene lagres og behandles med vårt eget undersøkelsesverktøy (Formbricks) på vår egen server i Norge — ikke hos en ekstern skyleverandør for dette formålet. Vi sender ikke bruker-ID, e-post eller kobling til kontoen din. Vi sender bare hvilken side du var på, uten søkeord eller andre parametere i nettadressen. Svarene kan inneholde valgene du sender inn og valgfri kort fritekst (inntil fem hundre tegn) — ikke skriv personopplysninger. Formålet er å forbedre innhold og funksjoner (samtykke, GDPR art. 6(1)(a)). Enkeltstående svar slettes senest tolv måneder etter at de ble gitt. I daglig drift ser vi bare sammenstilte tall og tema. Du må være minst seksten år for å bruke nettstedet (se aldersgrense). Du kan trekke samtykket tilbake når som helst på personvernsiden (valg om tilbakemeldingsundersøkelser), under Min side → Innstillinger → Personvern når du er innlogget, eller ved å velge «Nei takk» i banneret. Behandlingsansvarlig er ENK Dencker (organisasjonsnummer 934 538 498), jf. avsnitt om behandlingsansvarlig.';

/** Beskriver Rybbit (sidevisning, funneler, maskert session replay) i personvernerklæringen. */
export const PRIVACY_RYBBIT_ANALYTICS =
  'Vi bruker self-hostet Rybbit-analyse på server hos oss i Norge for å forstå hvordan folk navigerer på nettstedet (sidevisninger og funneler) og, når det er aktivert, for å forbedre brukeropplevelsen med sterkt maskerte session replay-opptak. All trafikk går via førsteparts adresser på www.folkets-meninger.no — ikke direkte til eksterne analyseverktøy. Rybbit bruker ikke informasjonskapsler for analyse og driver ikke kryss-nettstedssporing. Alle skjemainput, fritekstfelt, stemmer i avstemninger, holdningsvalg, valgomat-svar, meningsutkast og Stemme+-chat er automatisk maskert eller utelatt fra replay før noe lagres. Formålet er drift og forbedring av nettstedet (berettiget interesse, GDPR art. 6(1)(f)); vi selger ikke dataene og deler dem ikke med annonsenettverk.';

export const PRIVACY_AGE = `Du må være minst ${MIN_ACCOUNT_AGE_YEARS} år for å opprette konto. Vi gjennomfører ikke aldersverifisering utover det du bekrefter ved registrering.`;

/** Intern temabasert argumentanalyse — skal godkjennes av Mathias før merge (FD-69). */
export const PRIVACY_ARGUMENT_MAP_ANALYSIS =
  'Offentlige kommentarer på plattformen analyseres internt og anonymisert for å lage oversikter over argumenter per tema. Rådata som brukes i analysen slettes etter 30 dager.';
