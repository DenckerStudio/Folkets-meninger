import Link from 'next/link';
import { TrustDocLayout } from '@/components/trust/trust-doc-layout';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';
import {
  VOTE_STATS_API_DISCLAIMER,
  VOTE_STATS_API_PATH,
  VOTE_STATS_DEFAULT_LIMIT,
  VOTE_STATS_EXAMPLE_INSUFFICIENT_RESPONSE,
  VOTE_STATS_EXAMPLE_LIST_RESPONSE,
  VOTE_STATS_MAX_LIMIT,
  VOTE_STATS_MIN_VOTES_THRESHOLD,
  VOTE_STATS_LICENSE_ATTRIBUTION,
  VOTE_STATS_LICENSE_NAME,
  VOTE_STATS_LICENSE_URL,
  VOTE_STATS_REPRESENTATIVITY_NOTE,
  VOTE_STATS_REVALIDATE_SECONDS,
} from '@/lib/trust/vote-stats-open-api';

export const metadata = buildPageMetadata({
  title: 'Åpne data – stemmetall',
  description:
    'Dokumentasjon for det åpne JSON-API-et som viser historiske anonyme Nei/Blank/Ja-tall fra Folkets Meninger, med terskel og forbehold.',
  canonicalPath: routes.apneData,
});

const SECTION_LINKS = [
  { id: 'endepunkt', label: 'Endepunkt' },
  { id: 'parametere', label: 'Parametere' },
  { id: 'svar', label: 'Svarformat' },
  { id: 'terskel', label: 'Fem-stemmers terskel' },
  { id: 'forbehold', label: 'Forbehold' },
  { id: 'lisens', label: 'Lisens' },
  { id: 'eksempler', label: 'Eksempler' },
  { id: 'drift', label: 'Caching og begrensninger' },
] as const;

function FieldTable({
  rows,
}: {
  rows: { field: string; type: string; description: string }[];
}) {
  return (
    <div className="mt-4 overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[36rem] border-collapse text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/40 text-left">
            <th className="px-3 py-2 font-semibold text-foreground">Felt</th>
            <th className="px-3 py-2 font-semibold text-foreground">Type</th>
            <th className="px-3 py-2 font-semibold text-foreground">Forklaring</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.field} className="border-b border-border last:border-0">
              <td className="px-3 py-2 align-top font-mono text-xs text-foreground">{row.field}</td>
              <td className="px-3 py-2 align-top text-muted-foreground">{row.type}</td>
              <td className="px-3 py-2 align-top leading-relaxed">{row.description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ApneDataPage() {
  const exampleListJson = JSON.stringify(VOTE_STATS_EXAMPLE_LIST_RESPONSE, null, 2);
  const exampleInsufficientJson = JSON.stringify(VOTE_STATS_EXAMPLE_INSUFFICIENT_RESPONSE, null, 2);

  return (
    <TrustDocLayout
      title="Åpent API for historiske stemmetall"
      description="Maskinlesbar JSON for samme aggregater som vises under Åpen innsikt — historiske anonyme Nei/Blank/Ja-stemmer."
      relatedNavAriaLabel="Åpne data – relaterte tillitssider"
    >
      <aside
        aria-label="Åpne data – innhold på siden"
        className="rounded-2xl border border-border bg-muted/30 p-4 text-sm"
      >
        <p className="font-semibold text-foreground">På denne siden</p>
        <nav aria-label="Åpne data – hopp til avsnitt" className="mt-3">
          <ul className="space-y-2">
            {SECTION_LINKS.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-2 hover:underline"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <section id="endepunkt" className="scroll-mt-24">
        <h2 className="text-xl font-bold text-foreground">Endepunkt</h2>
        <p className="mt-2 text-sm leading-relaxed">
          <strong className="font-semibold text-foreground">URL:</strong>{' '}
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{VOTE_STATS_API_PATH}</code>
        </p>
        <p className="mt-2 text-sm leading-relaxed">
          <strong className="font-semibold text-foreground">Metode:</strong> <code className="font-mono text-xs">GET</code>{' '}
          — ingen autentisering. Svaret er <code className="font-mono text-xs">application/json</code>.
        </p>
        <p className="mt-2 text-sm leading-relaxed">
          <strong className="font-semibold text-foreground">Lisensheadere:</strong>{' '}
          <code className="font-mono text-xs">Link</code> (
          <code className="font-mono text-xs">{'rel="license"'}</code>) og{' '}
          <code className="font-mono text-xs">X-License</code> — se{' '}
          <a
            href="#lisens"
            className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-2 hover:underline"
          >
            Lisens
          </a>
          .
        </p>
        <p className="mt-3 text-sm leading-relaxed">
          Tallene er historiske anonyme Nei/Blank/Ja-stemmer fra perioden før dagens avstemninger på sakssiden ble
          standardisert — ikke dagens holdninger (enig/uenig). Se også{' '}
          <Link
            href={routes.innsikt}
            className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-2 hover:underline"
          >
            Åpen innsikt
          </Link>{' '}
          for menneskelesbar visning.
        </p>
      </section>

      <section id="parametere" className="scroll-mt-24">
        <h2 className="text-xl font-bold text-foreground">Spørreparametere</h2>
        <FieldTable
          rows={[
            {
              field: 'issue_id',
              type: 'string (valgfri)',
              description:
                'Stortinget-sak-ID. Når den er satt, returneres én sak (eller et «utilstrekkelig datagrunnlag»-svar). Uten denne hentes en liste med flere saker.',
            },
            {
              field: 'limit',
              type: 'heltall (valgfri)',
              description: `Maks antall saker som vurderes i listevisning. Standard ${VOTE_STATS_DEFAULT_LIMIT}, minimum 1, maksimum ${VOTE_STATS_MAX_LIMIT}. Ignoreres når issue_id er satt.`,
            },
          ]}
        />
      </section>

      <section id="svar" className="scroll-mt-24">
        <h2 className="text-xl font-bold text-foreground">Svarformat</h2>
        <h3 className="mt-4 text-base font-semibold text-foreground">Liste (uten issue_id)</h3>
        <p className="mt-2 text-sm leading-relaxed">
          Rotobjektet inneholder metadata og en <code className="font-mono text-xs">issues</code>-liste. Kun saker med
          nok stemmer er med (se terskel). Listen sorteres synkende på <code className="font-mono text-xs">total</code>.
        </p>
        <FieldTable
          rows={[
            { field: 'generatedAt', type: 'string (ISO 8601)', description: 'Når snapshotet ble bygget.' },
            {
              field: 'minVotesThreshold',
              type: 'number',
              description: `Minimum antall stemmer før tall publiseres (i koden: ${VOTE_STATS_MIN_VOTES_THRESHOLD}).`,
            },
            { field: 'disclaimer', type: 'string', description: 'Fast forbeholdstekst om dataenes art og begrensninger.' },
            {
              field: 'license',
              type: 'object',
              description: 'Lisens (NLOD 2.0) med navn, url, identifier og påkrevd kreditering.',
            },
            { field: 'issues', type: 'array', description: 'Saker som har tilstrekkelig datagrunnlag.' },
          ]}
        />
        <p className="mt-4 text-sm font-semibold text-foreground">Felter per element i issues</p>
        <FieldTable
          rows={[
            { field: 'stortingetIssueId', type: 'string', description: 'Stortinget sin sak-ID.' },
            { field: 'title', type: 'string', description: 'Sakstittel fra databasen.' },
            { field: 'status', type: 'string | null', description: 'Saksstatus om tilgjengelig.' },
            { field: 'against', type: 'number', description: 'Antall Nei-stemmer (kun når terskel er nådd).' },
            { field: 'abstain', type: 'number', description: 'Antall Blank-stemmer.' },
            { field: 'for', type: 'number', description: 'Antall Ja-stemmer.' },
            { field: 'total', type: 'number', description: 'Sum av Nei, Blank og Ja.' },
            {
              field: 'sufficientData',
              type: 'boolean',
              description: 'Alltid true i listevisning (saker under terskel filtreres bort).',
            },
            { field: 'stortingetUrl', type: 'string (URL)', description: 'Lenke til saken på stortinget.no.' },
            { field: 'sakPageUrl', type: 'string (URL)', description: 'Lenke til sakssiden på Folkets Meninger.' },
            { field: 'updatedAt', type: 'string (ISO 8601)', description: 'Samme tidsstempel som generatedAt for raden.' },
          ]}
        />

        <h3 className="mt-6 text-base font-semibold text-foreground">Én sak (med issue_id, tilstrekkelig data)</h3>
        <p className="mt-2 text-sm leading-relaxed">
          Flat JSON med feltene over (camelCase) pluss <code className="font-mono text-xs">disclaimer</code> og{' '}
          <code className="font-mono text-xs">generated_at</code> (ISO 8601). Det er ikke et{' '}
          <code className="font-mono text-xs">issues</code>-array.
        </p>

        <h3 className="mt-6 text-base font-semibold text-foreground">Utilstrekkelig datagrunnlag (med issue_id)</h3>
        <p className="mt-2 text-sm leading-relaxed">
          Returneres når saken mangler, har færre enn terskelen stemmer, eller ikke kvalifiserer. Ingen fordeling mellom
          Nei/Blank/Ja. Feltnavn er her snake_case:
        </p>
        <FieldTable
          rows={[
            { field: 'stortinget_issue_id', type: 'string', description: 'ID-en du spurte etter.' },
            { field: 'sufficient_data', type: 'boolean', description: 'false.' },
            { field: 'min_votes_threshold', type: 'number', description: `Terskel (${VOTE_STATS_MIN_VOTES_THRESHOLD}).` },
            { field: 'message', type: 'string', description: '«Utilstrekkelig datagrunnlag».' },
            { field: 'disclaimer', type: 'string', description: 'Samme forbeholdstekst som i listevisning.' },
            { field: 'generated_at', type: 'string (ISO 8601)', description: 'Tidsstempel for svaret.' },
          ]}
        />
      </section>

      <section id="terskel" className="scroll-mt-24">
        <h2 className="text-xl font-bold text-foreground">Fem-stemmers terskel</h2>
        <p className="mt-2 text-sm leading-relaxed">
          Aggregater publiseres først når en sak har minst{' '}
          <strong className="font-semibold text-foreground">{VOTE_STATS_MIN_VOTES_THRESHOLD}</strong> historiske stemmer
          totalt. Verdien kommer fra <code className="font-mono text-xs">MIN_PUBLIC_AGGREGATE_N</code> i kodebasen (k-anonymitet).
        </p>
        <p className="mt-3 text-sm leading-relaxed">
          Under terskelen vises ikke saken i liste-API-et. Med <code className="font-mono text-xs">issue_id</code> får du
          i stedet <code className="font-mono text-xs">sufficient_data: false</code>,{' '}
          <code className="font-mono text-xs">min_votes_threshold: {VOTE_STATS_MIN_VOTES_THRESHOLD}</code> og ingen
          stemmefordeling.
        </p>
      </section>

      <section id="forbehold" className="scroll-mt-24">
        <h2 className="text-xl font-bold text-foreground">Forbehold</h2>
        <p className="mt-2 text-sm leading-relaxed">{VOTE_STATS_REPRESENTATIVITY_NOTE}</p>
        <p className="mt-3 text-sm leading-relaxed">
          API-et inkluderer også denne fast teksten i <code className="font-mono text-xs">disclaimer</code>:
        </p>
        <p className="mt-3 rounded-xl border border-border bg-muted/30 p-4 text-sm leading-relaxed text-muted-foreground">
          {VOTE_STATS_API_DISCLAIMER}
        </p>
        <p className="mt-3 text-sm">
          <Link
            href={routes.omMetode}
            className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-2 hover:underline"
          >
            Metode for avstemninger
          </Link>{' '}
          forklarer hvordan tall telles i dagens avstemninger.
        </p>
      </section>

      <section id="lisens" className="scroll-mt-24">
        <h2 className="text-xl font-bold text-foreground">Lisens</h2>
        <p className="mt-2 text-sm leading-relaxed">
          Tallene fra dette API-et er lisensiert under{' '}
          <strong className="font-semibold text-foreground">{VOTE_STATS_LICENSE_NAME}</strong>. Full tekst finnes hos
          Digitaliseringsdirektoratet:
        </p>
        <p className="mt-3">
          <a
            href={VOTE_STATS_LICENSE_URL}
            className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-2 hover:underline"
            rel="license"
          >
            Digitaliseringsdirektoratets nettside
          </a>
        </p>
        <p className="mt-3 text-sm leading-relaxed">
          Ved videre bruk av dataene skal du kreditere{' '}
          <strong className="font-semibold text-foreground">{VOTE_STATS_LICENSE_ATTRIBUTION}</strong> som kilde, i tråd
          med lisensens krav om navngivelse.
        </p>
      </section>

      <section id="eksempler" className="scroll-mt-24">
        <h2 className="text-xl font-bold text-foreground">Eksempler</h2>
        <p className="mt-2 text-sm leading-relaxed">Liste (standard limit):</p>
        <pre className="mt-2 overflow-x-auto rounded-xl border border-border bg-card p-4 text-xs leading-relaxed text-foreground">
          {`curl -sS 'https://www.folkets-meninger.no${VOTE_STATS_API_PATH}?limit=10'`}
        </pre>
        <p className="mt-4 text-sm leading-relaxed">Én sak:</p>
        <pre className="mt-2 overflow-x-auto rounded-xl border border-border bg-card p-4 text-xs leading-relaxed text-foreground">
          {`curl -sS 'https://www.folkets-meninger.no${VOTE_STATS_API_PATH}?issue_id=103102'`}
        </pre>
        <p className="mt-4 text-sm font-semibold text-foreground">Eksempelsvar (liste) — fiktive tall</p>
        <pre className="mt-2 overflow-x-auto rounded-xl border border-border bg-card p-4 text-xs leading-relaxed text-foreground">
          {exampleListJson}
        </pre>
        <p className="mt-4 text-sm font-semibold text-foreground">Eksempelsvar (utilstrekkelig) — fiktivt</p>
        <pre className="mt-2 overflow-x-auto rounded-xl border border-border bg-card p-4 text-xs leading-relaxed text-foreground">
          {exampleInsufficientJson}
        </pre>
      </section>

      <section id="drift" className="scroll-mt-24">
        <h2 className="text-xl font-bold text-foreground">Caching og begrensninger</h2>
        <p className="mt-2 text-sm leading-relaxed">
          Ruten er markert som dynamisk, med <code className="font-mono text-xs">revalidate = {VOTE_STATS_REVALIDATE_SECONDS}</code>{' '}
          sekunder i Next.js-konfigurasjonen. Data hentes fra databasen ved forespørsel; forvent at innholdet kan endre seg
          når nye stemmer passerer terskelen.
        </p>
        <p className="mt-3 text-sm leading-relaxed">
          Dette endepunktet har ikke egen rate limit i middleware (i motsetning til flere skrive- og chat-API-er). Bruk
          fornuftig polling. Det finnes ingen CSV-eksport for dette API-et.
        </p>
      </section>
    </TrustDocLayout>
  );
}