/**
 * Underleverandører verifisert fra app-kode, env og workflows (okt. 2026).
 */

export type SubprocessorRow = {
  name: string;
  purpose: string;
  hosting: string;
  /** Where we found this in the repo (for maintainers). */
  codeRef: string;
};

/** Vises øverst på personvern-siden — bekreftet av eier (Mathias, okt. 2026). */
export const TRUST_HOSTING_SUMMARY =
  'Appen og databasen driftes på server i Norge.';

/**
 * Tjenester som kjører på våre egne servere (ikke separate SaaS-hostere for app/DB).
 */
export const TRUST_COOLIFY_STACK: SubprocessorRow[] = [
  {
    name: 'Folkets Meninger (nettjeneste)',
    purpose:
      'Nettside og dashboard der du leser saker, stemmer, skriver meninger og bruker avstemninger. Innlogging og sikkerhet håndteres her.',
    hosting: 'Egne servere i Norge.',
    codeRef: 'package.json, app/, middleware.ts',
  },
  {
    name: 'Database på våre egne servere i Norge',
    purpose:
      'Lagring av kontoer, stemmer, holdninger, avstemninger, saksdata, dokumentutdrag og AI-sammendrag.',
    hosting: 'Egne servere i Norge.',
    codeRef: 'NEXT_PUBLIC_SUPABASE_URL, supabase/migrations/',
  },
  {
    name: 'Automatiserte datajobber',
    purpose:
      'Planlagte jobber som henter og oppdaterer data fra Stortinget, lager AI-sammendrag, forbereder søk i dokumenter og systemgenererte avstemninger.',
    hosting: 'Egne servere i Norge.',
    codeRef: 'workflows/n8n/',
  },
  {
    name: 'Språkmodell (eget oppsett)',
    purpose:
      'En språkmodell på våre egne servere i Norge brukes til saksammendrag, utkast til systemavstemninger og søk i saksdokumenter.',
    hosting: 'Egne servere i Norge.',
    codeRef: 'workflows/n8n/ai-summary-backfill.workflow.ts, scripts/backfill-embedding-v2.ts',
  },
  {
    name: 'Kildesøk på nettet',
    purpose: 'Hjelper Stemme+-chat med å finne oppdaterte kilder utenfor Stortingets åpne data.',
    hosting: 'Egne servere i Norge.',
    codeRef: 'lib/chat/searxng.ts',
  },
  {
    name: 'Rybbit (analyse)',
    purpose:
      'Anonym sidevisning og besøksstrømmer (funneler), og valgfri session replay med streng masking for brukervennlighet — proxy via nettstedet.',
    hosting: 'Egen server i Norge (internt nett; nås av appen via RYBBIT_LAN_URL).',
    codeRef: 'lib/analytics/rybbit-proxy.ts, app/api/rybbit/, lib/analytics/rybbit-script.tsx',
  },
];

/**Eksterne tjenester utenfor norsk server — listes separat med hosting. */
export const TRUST_THIRD_PARTY_PROVIDERS: SubprocessorRow[] = [
  {
    name: 'Stripe',
    purpose:
      'Valgfritt abonnement Stemme+ (betaling, kundeportal og kvitteringer).',
    hosting: 'Stripe (internasjonal betalingsplattform; typisk USA/EU avhengig av produkt og DPA).',
    codeRef: 'app/api/stemme-plus/, app/api/webhooks/stripe/, lib/stripe/',
  },
  {
    name: 'Google (OAuth)',
    purpose: 'Valgfri innlogging via Google-konto (OAuth).',
    hosting: 'Google (globalt; databehandling via Google og innloggingsoppsettet).',
    codeRef: 'app/auth/login/login-client.tsx',
  },
  {
    name: 'Stortinget (data.stortinget.no)',
    purpose: 'Offentlig API for saker, dokumenter, voteringer og høringer — kun lesing i appen.',
    hosting: 'Stortingets tjenester i Norge.',
    codeRef: 'lib/stortinget*.ts',
  },
  {
    name: 'E-postleverandør',
    purpose: 'Velkomst- og varsel-e-post du har slått på i innstillingene.',
    hosting: 'Avhenger av valgt e-postleverandør.',
    codeRef: 'lib/email/',
  },
  {
    name: 'Brukerens egen LLM-leverandør (BYOK)',
    purpose:
      'Stemme+ kan lagre kryptert API-nøkkel og sende chat (og holdninger du samtykker til) til leverandøren du velger (for eksempel OpenAI, Anthropic, Google eller annen kompatibel tjeneste).',
    hosting: 'Der leverandøren hoster modellen (ofte USA/EU; utenfor vår kontroll).',
    codeRef: 'lib/byok/, user_llm_credentials, lib/chat/personal-tools.ts',
  },
];

export const TRUST_ANALYTICS_NOTE =
  'Vi bruker ikke Google Analytics eller andre annonseanalyseverktøy. Besøk telles anonymt på våre egne servere i Norge (sidevisning, henvisning, delingslenke og aggregerte feilkoder), via egen analyse, self-hostet Umami og self-hostet Rybbit — uten analyse-informasjonskapsler og uten kryss-nettstedssporing. Rybbit kan ta opp sterkt maskerte session replay for brukervennlighet; politiske valg, stemmer, skjemafelt og chat er maskert eller utelatt (se avsnittet om Rybbit). Umami lagrer ikke IP-adresser og identifiserer ikke enkeltpersoner — kun aggregert sidebruk. Admin, innlogging, Min side og sider med persondata eller id-er i URL måles ikke der det er praktisk. Crawlere filtreres der det er praktisk. Råhendelser slettes etter inntil 365 dager. Vi selger ikke disse opplysningene og deler dem ikke med annonsenettverk. Innloggede administratorer kan se hvem som har opprettet en delingslenke, men ikke hvem som klikket.';
