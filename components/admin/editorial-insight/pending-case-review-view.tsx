import Link from 'next/link';
import { PageHeader } from '@/components/page-header';
import { adminHubRoutes, godkjenningHref } from '@/lib/admin/hub-routes';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import { routes } from '@/lib/routes';
import { describeBlogCoverageIssue } from '@/lib/admin/editorial-insight/official-blog-coverage-scan';
import type { PendingBlogDraftPreview } from '@/lib/admin/editorial-insight/pending-blog-draft-preview';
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
  verify_coverage:'Treff eller livssyklusstatus kunne ikke klassifiseres sikkert.',
} as const;

function Citations({indices}:{indices:readonly (1|2)[]}) {
  return <span className="text-xs font-medium">{indices.map(index=><a key={index} href={'#manus-kilde-'+index} aria-label={'Kilde '+index} className="mr-1 inline-block text-brand hover:underline">[{index}]</a>)}</span>;
}

export function PendingBlogCaseReviewView({result,preview}:{result:PendingBlogCaseReview;preview:PendingBlogDraftPreview}) {
  return (
    <div className="mx-auto max-w-4xl space-y-5" lang="nb-NO">
      <Link href={adminHubRoutes.innsikt} className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">← Til redaksjonelle muligheter</Link>
      <PageHeader title="Kildebasert artikkelkandidat" description="Skrivebeskyttet vurdering av et pågående representantforslag, før eventuell redaksjonell bearbeiding."/>
      {!result.ok ? (
        <section className="rounded-2xl border border-border bg-card p-5 text-sm" role="status">
          <p className="font-semibold text-foreground">Holdes tilbake</p>
          <p className="mt-2 text-muted-foreground">{holdLabels[result.reason]}</p>
          {result.reason==='coverage_unavailable'&&result.coverageIssue&&<p className="mt-2 text-muted-foreground">{describeBlogCoverageIssue(result.coverageIssue)}</p>}
          {result.coverageAction && <p className="mt-2 text-muted-foreground">{actionLabels[result.coverageAction]}</p>}
          <Link href={godkjenningHref('blogginnlegg')} className="mt-2 inline-flex min-h-11 items-center text-brand hover:underline">Se bloggutkast og arkiv</Link>
        </section>
      ) : !preview.ok ? (
        <section className="rounded-2xl border border-border bg-card p-5 text-sm" role="status">
          <p className="font-semibold text-foreground">Manusforhåndsvisning holdes tilbake</p>
          <p className="mt-2 text-muted-foreground">Kildebeviset er ikke lenger tilstrekkelig eller aktuelt. Last siden på nytt for ny vurdering.</p>
        </section>
      ) : (
        <>
          <section className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
            <p className="text-xs font-medium text-muted-foreground">Sak {result.caseId} · {result.reference} · Under behandling</p>
            <p className="text-sm font-medium text-foreground">{result.officialTitle}</p>
            <p className="text-xs text-muted-foreground">Kilde kontrollert {new Intl.DateTimeFormat('nb-NO',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Oslo'}).format(new Date(result.verifiedAt))}. Ingen eksakte treff i den kontrollerte bloggdekningen; det beviser ikke at temaet er udekket.</p>
            <div className="flex flex-wrap gap-3">
              <a href={result.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm text-brand hover:underline">Originaldokument</a>
              <a href={result.officialCaseUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm text-brand hover:underline">Stortingets sak</a>
              <PublicSiteLink href={routes.sak(result.caseId)} className="inline-flex min-h-11 items-center text-sm text-brand hover:underline">Sakssiden</PublicSiteLink>
            </div>
          </section>
          <article aria-label="Redaksjonell manusforhåndsvisning" className="space-y-5 rounded-2xl border border-border bg-card p-4 sm:p-6">
            <header className="space-y-2">
              <p className="text-xs font-semibold text-brand">Manusforhåndsvisning · ikke lagret · uten AI</p>
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">{preview.title}</h2>
              <p className="text-base leading-relaxed text-foreground">{preview.excerpt.text} <Citations indices={preview.excerpt.citations}/></p>
            </header>
            <p className="text-sm leading-relaxed text-foreground">{preview.context.text} <Citations indices={preview.context.citations}/></p>
            <section className="space-y-3">
              <h3 className="text-lg font-semibold text-foreground">Hva forslagsstillerne ber om ({preview.proposals.length})</h3>
              <p className="text-sm text-muted-foreground">Ordrette forslagsavsnitt fra originaldokumentet.</p>
              <ol className="list-decimal space-y-3 pl-5">
                {preview.proposals.map(item=>(
                  <li key={item.quoteSha256} className="pl-1 text-sm text-muted-foreground">
                    <blockquote className="border-l-2 border-border pl-3 text-sm leading-relaxed text-foreground">{item.text}</blockquote>
                    <Citations indices={[item.citation]}/>
                  </li>
                ))}
              </ol>
            </section>
            <section className="space-y-2">
              <h3 className="text-lg font-semibold text-foreground">Dette vet vi ikke ennå</h3>
              {preview.limitations.map(text=><p key={text} className="text-sm leading-relaxed text-foreground">{text}</p>)}
            </section>
            <section className="space-y-2 border-t border-border pt-3">
              <h3 className="text-base font-semibold text-foreground">Kilder til dette manuset</h3>
              <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                {preview.sources.map(source=>(
                  <li id={'manus-kilde-'+source.index} key={source.index}>
                    <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">{source.label}</a>
                  </li>
                ))}
              </ol>
            </section>
          </article>
          <section className="space-y-2 rounded-2xl border border-border bg-card p-4 sm:p-5">
            <h2 className="text-base font-semibold text-foreground">Uavklart før et bloggutkast kan godkjennes</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Kontroller gjeldende lov, faktisk behandling og eventuell tidsplan.</li>
              <li>Undersøk hvem som berøres, praktiske virkninger og hvordan tiltakene er avgrenset.</li>
              <li>Verifiser kostnader, usikkerhet og uavhengige argumenter for og mot.</li>
              <li>Søk etter overlappende temaer i publiserte, aktive, utløpte og avviste bloggutkast.</li>
              <li>Kontroller kildene, dagsgrensene og historikken på nytt før eventuell opprettelse.</li>
            </ul>
            <p className="text-sm font-medium text-foreground">Ingen artikkel opprettes, genereres eller publiseres i denne visningen. Dette er et automatisk sammenstilt kildemanus, ikke et lagret eller godkjent bloggutkast. Redaksjonell vurdering kreves.</p>
            <Link href={godkjenningHref('blogginnlegg')} className="inline-flex min-h-11 items-center text-sm text-brand hover:underline">Se bloggutkast og arkiv</Link>
          </section>
        </>
      )}
    </div>
  );
}
