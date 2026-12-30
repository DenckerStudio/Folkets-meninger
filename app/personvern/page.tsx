import Link from 'next/link';
import { TrustDocLayout } from '@/components/trust/trust-doc-layout';
import {
  TRUST_ANALYTICS_NOTE,
  TRUST_COOLIFY_STACK,
  TRUST_HOSTING_SUMMARY,
  TRUST_THIRD_PARTY_PROVIDERS,
} from '@/lib/trust/subprocessors';
import { PrivacyInnspillLink, PublicResponsibleBlock } from '@/lib/legal/public-contact';
import {
  PRIVACY_AGE,
  PRIVACY_ARGUMENT_MAP_ANALYSIS,
  PRIVACY_COMPLAINT,
  PRIVACY_COOKIES,
  PRIVACY_FORMBRICKS_SURVEYS,
  PRIVACY_NOTICE_UPDATED,
  PRIVACY_PROCESSING_TABLE,
  PRIVACY_RECIPIENTS_INTRO,
  PRIVACY_RIGHTS,
  PRIVACY_RYBBIT_ANALYTICS,
  PRIVACY_TRANSFERS,
} from '@/lib/legal/privacy-notice-content';
import {
  PRIVACY_PERSONALIZATION_ACCOUNT_SECTION,
  PRIVACY_PERSONALIZATION_ANONYMOUS_SECTION,
} from '@/lib/legal/privacy-personalization-sections';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { PersonvernFormbricksConsentBlock } from '@/components/formbricks/personvern-formbricks-consent-block';
import { routes } from '@/lib/routes';
import type { SubprocessorRow } from '@/lib/trust/subprocessors';

export const metadata = buildPageMetadata({
  title: 'Personvernerklæring',
  description:
    'Personvernerklæring for Folkets Meninger: formål, rettslig grunnlag, lagring, underleverandører og dine rettigheter.',
  canonicalPath: routes.personvern,
});

function SubprocessorList({ rows }: { rows: SubprocessorRow[] }) {
  return (
    <ul className="mt-4 space-y-4">
      {rows.map((row) => (
        <li
          key={row.name}
          className="rounded-xl border border-border bg-card p-4 shadow-sm"
        >
          <h3 className="font-semibold text-foreground">{row.name}</h3>
          <p className="mt-1 text-sm">
            <span className="font-medium">Formål:</span> {row.purpose}
          </p>
          <p className="mt-1 text-sm">
            <span className="font-medium">Hosting:</span> {row.hosting}
          </p>
        </li>
      ))}
    </ul>
  );
}

export default function PersonvernPage() {
  return (
    <TrustDocLayout
      title="Personvernerklæring"
      description={`Sist oppdatert: ${PRIVACY_NOTICE_UPDATED}. Les om hvordan vi behandler personopplysninger i Folkets Meninger.`}
    >
      <section className="space-y-3 text-sm leading-relaxed">
        <h2 className="text-xl font-bold text-foreground">1. Hvem er ansvarlig?</h2>
        <PublicResponsibleBlock />
        <p>
          For personvernhenvendelser kan du også bruke{' '}
          <PrivacyInnspillLink />.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed">
        <h2 className="text-xl font-bold text-foreground">2. Hva behandler vi, hvorfor og hvor lenge?</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 pr-3 font-semibold">Formål</th>
                <th className="py-2 pr-3 font-semibold">Opplysninger</th>
                <th className="py-2 pr-3 font-semibold">Grunnlag</th>
                <th className="py-2 font-semibold">Lagring</th>
              </tr>
            </thead>
            <tbody>
              {PRIVACY_PROCESSING_TABLE.map((row) => (
                <tr key={row.purpose} className="border-b border-border align-top">
                  <td className="py-3 pr-3">{row.purpose}</td>
                  <td className="py-3 pr-3 text-muted-foreground">{row.data}</td>
                  <td className="py-3 pr-3 text-muted-foreground">{row.legalBasis}</td>
                  <td className="py-3 text-muted-foreground">{row.retention}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-muted-foreground">
          Navn og e-post er påkrevd ved registrering for å opprette konto. Uten dette kan du ikke bruke
          innloggede funksjoner.
        </p>
        <p>{PRIVACY_ARGUMENT_MAP_ANALYSIS}</p>
        <h3 className="text-lg font-semibold text-foreground pt-2">
          {PRIVACY_PERSONALIZATION_ACCOUNT_SECTION.title}
        </h3>
        <p>{PRIVACY_PERSONALIZATION_ACCOUNT_SECTION.body}</p>
        <h3 className="text-lg font-semibold text-foreground pt-2">
          {PRIVACY_PERSONALIZATION_ANONYMOUS_SECTION.title}
        </h3>
        <p>{PRIVACY_PERSONALIZATION_ANONYMOUS_SECTION.body}</p>
        <h3 className="text-lg font-semibold text-foreground pt-2">Nyhetsbrev uten konto</h3>
        <p>
          Du kan melde deg på nyhetsbrev med bare e-postadresse på{' '}
          <Link href={routes.newsletter} className="font-medium text-brand underline">
            nyhetsbrev-siden
          </Link>
          . Vi lagrer e-postadressen, status for påmelding (venter på bekreftelse, bekreftet eller
          avmeldt) og tekniske, krypterte «fingeravtrykk» av bekreftelses- og avmeldingslenker — ikke
          selve lenkene i klartekst. Formålet er å sende nyhetsbrev du har bedt om. Behandlingsgrunnlaget
          er samtykke, som du kan trekke tilbake ved avmelding (lenke i hver e-post) eller ved å melde
          deg på igjen etter avmelding. Opplysningene lagres til du melder deg av, eller inntil vi
          sletter dem på forespørsel. Innsyn, retting eller sletting av nyhetsbrev-data kan du be om via{' '}
          <Link
            href={`${routes.innspill}?kategori=personvern`}
            className="font-medium text-brand underline"
          >
            innspillsskjemaet med kategori personvern
          </Link>
          .
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed">
        <h2 className="text-xl font-bold text-foreground">3. Mottakere og underleverandører</h2>
        <p>{PRIVACY_RECIPIENTS_INTRO}</p>
        <p className="font-medium text-foreground">{TRUST_HOSTING_SUMMARY}</p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-foreground">4. Egen drift (Norge)</h2>
        <SubprocessorList rows={TRUST_COOLIFY_STACK} />
      </section>

      <section>
        <h2 className="text-xl font-bold text-foreground">5. Andre leverandører</h2>
        <SubprocessorList rows={TRUST_THIRD_PARTY_PROVIDERS} />
      </section>

      <section className="space-y-2 text-sm leading-relaxed">
        <h2 className="text-xl font-bold text-foreground">6. Overføring utenfor EU/EØS</h2>
        <p>{PRIVACY_TRANSFERS}</p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed">
        <h2 className="text-xl font-bold text-foreground">7. Dine rettigheter</h2>
        <p>{PRIVACY_RIGHTS}</p>
        <p>
          Samtykke til politiske holdninger administreres under{' '}
          <Link
            href={`${routes.minSide}/personvern`}
            className="font-medium text-brand underline"
          >
            Min side → Personvern
          </Link>
          .
        </p>
        <p>{PRIVACY_COMPLAINT}</p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed">
        <h2 className="text-xl font-bold text-foreground">8. Informasjonskapsler og lokal lagring</h2>
        <p>{PRIVACY_COOKIES}</p>
        <h3 className="text-lg font-semibold text-foreground pt-2">Tilbakemeldingsundersøkelser (Formbricks)</h3>
        <p data-testid="personvern-formbricks">{PRIVACY_FORMBRICKS_SURVEYS}</p>
        <PersonvernFormbricksConsentBlock />
        <h3 className="text-lg font-semibold text-foreground pt-2">Rybbit-analyse og maskert session replay</h3>
        <p>{PRIVACY_RYBBIT_ANALYTICS}</p>
        <p className="text-muted-foreground">{TRUST_ANALYTICS_NOTE}</p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed">
        <h2 className="text-xl font-bold text-foreground">9. Aldersgrense</h2>
        <p>{PRIVACY_AGE}</p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed">
        <h2 className="text-xl font-bold text-foreground">10. AI og modeller</h2>
        <p>
          Se{' '}
          <Link href={routes.omAi} className="font-medium text-brand underline">
            AI og modeller
          </Link>{' '}
          for plattformens AI-sammendrag.
        </p>
      </section>

    </TrustDocLayout>
  );
}
