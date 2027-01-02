import Link from 'next/link';
import { PageHeader } from '@/components/page-header';
import { adminHubRoutes, godkjenningHref } from '@/lib/admin/hub-routes';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import { routes } from '@/lib/routes';
import type { PendingBlogCaseReview } from '@/lib/admin/editorial-insight/pending-case-review';

const holdLabels = {
  invalid_case:'Ugyldig saks-ID.',
  case_not_eligible:'Saken er ikke bekreftet aktuell og under behandling.',
  coverage_unavailable:'Bloggdekningen kunne ikke bekreftes. Ingen ny kandidat vurderes før den er avklart.',
  existing_blog_coverage:'En relatert bloggpost eller et utkast finnes allerede. Vurder eksisterende innhold først.',
  unsupported_document:'Denne kildetypen kan ikke avgrenses sikkert. Her støttes foreløpig ett entydig representantforslag (Dokument 8 S).',
  source_unavailable:'Den aktuelle offisielle kilden kunne ikke bekreftes. Prøv igjen senere.',
  source_conflict:'Kildene eller saksstatusen var ikke entydige eller endret seg under kontrollen. Vurder dem på nytt.',
  unsupported_proposal_structure:'Forslagsavsnittene kunne ikke avgrenses sikkert. Les originaldokumentet.',
} as const;
const actionLabels = {
  already_recently_covered:'Nylig publisert innhold.',
  review_existing:'Aktivt utkast.',
  hold_rejected:'Avvist utkast – ikke skriv en kopi.',
  recover_existing:'Utløpt utkast – vurder arkivet, ikke gjenopprett automatisk.',
  assess_update:'Eldre publisert innhold – vurder om det bør oppdateres.',
  verify_coverage:'Uavklart dekning.',
} as const;

export function PendingBlogCaseReviewView({result}:{result:PendingBlogCaseReview}) {
  return (
    <div className="mx-auto max-w-4xl space-y-5" lang="nb-NO">
      <Link href={adminHubRoutes.innsikt} className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">← Til redaksjonelle muligheter</Link>
      <PageHeader title="Kildebasert artikkelkandidat" description="Skrivebeskyttet vurdering av et pågående representantforslag, før eventuell redaksjonell bearbeiding."/>
      {!result.ok ? (
        <section className="rounded-2xl border border-border bg-card p-5 text-sm" role="status">
          <p className="font-semibold text-foreground">Holdes tilbake</p>
          <p className="mt-2 text-muted-foreground">{holdLabels[result.reason]}</p>
          {result.coverageAction && <p className="mt-2 text-muted-foreground">{actionLabels[result.coverageAction]}</p>}
          <Link href={godkjenningHref('blogginnlegg')} className="mt-2 inline-flex min-h-11 items-center text-brand hover:underline">Se bloggutkast og arkiv</Link>
        </section>
      ) : (
        <>
          <section className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
            <p className="text-xs font-medium text-muted-foreground">Sak {result.caseId} · {result.reference} · Under behandling</p>
            <p className="text-sm font-medium text-foreground">{result.officialTitle}</p>
            <p className="text-xs text-muted-foreground">Mulig arbeidstittel (ikke ferdig bloggtekst)</p>
            <h2 className="text-lg font-semibold text-foreground">{result.workingTitle}</h2>
            <p className="text-sm text-foreground">{result.neutralLead}</p>
            <p className="text-xs text-muted-foreground">Kilde kontrollert {new Intl.DateTimeFormat('nb-NO',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Oslo'}).format(new Date(result.verifiedAt))}. Ingen eksakte treff i den kontrollerte bloggdekningen; det beviser ikke at temaet er udekket.</p>
            <div className="flex flex-wrap gap-3">
              <a href={result.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm text-brand hover:underline">Originaldokument</a>
              <a href={result.officialCaseUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm text-brand hover:underline">Stortingets sak</a>
              <PublicSiteLink href={routes.sak(result.caseId)} className="inline-flex min-h-11 items-center text-sm text-brand hover:underline">Sakssiden</PublicSiteLink>
            </div>
          </section>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Hva forslagsstillerne ber om ({result.items.length})</h2>
            <p className="text-sm text-muted-foreground">Ordrette forslagsavsnitt. Ett avsnitt kan inneholde flere tiltak. De er ikke vedtak, gjeldende lov eller uavhengige fakta om virkninger.</p>
            <ol className="space-y-2">
              {result.items.map((item,index)=>(
                <li key={item.id} className="rounded-xl border border-border bg-card p-4">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Forslagsavsnitt {index+1}</p>
                  <blockquote className="break-words text-sm text-foreground">{item.quote}</blockquote>
                </li>
              ))}
            </ol>
          </section>
          <section className="space-y-2 rounded-2xl border border-border bg-card p-4 sm:p-5">
            <h2 className="text-base font-semibold text-foreground">Uavklart før et bloggutkast kan godkjennes</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Kontroller gjeldende lov, faktisk behandling og eventuell tidsplan.</li>
              <li>Undersøk hvem som berøres, praktiske virkninger og hvordan tiltakene er avgrenset.</li>
              <li>Verifiser kostnader, usikkerhet og uavhengige argumenter for og mot.</li>
              <li>Søk etter overlappende temaer i publiserte, aktive, utløpte og avviste bloggutkast.</li>
              <li>Kontroller kildene, dagsgrensene og historikken på nytt før eventuell opprettelse.</li>
            </ul>
            <p className="text-sm font-medium text-foreground">Ingen artikkel opprettes, genereres eller publiseres i denne visningen. Redaksjonell vurdering kreves.</p>
            <Link href={godkjenningHref('blogginnlegg')} className="inline-flex min-h-11 items-center text-sm text-brand hover:underline">Se bloggutkast og arkiv</Link>
          </section>
        </>
      )}
    </div>
  );
}
