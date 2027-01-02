import type { ProposalItemReviewResult } from '@/lib/admin/poll-threshold/proposal-item-review';
import { PageHeader } from '@/components/page-header';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import { routes } from '@/lib/routes';

export function ProposalItemReviewView({result}:{result:ProposalItemReviewResult}) {
  const reason = !result.ok ? {
    INVALID_CASE:'Ugyldig saks-ID.',
    CASE_NOT_ELIGIBLE:'Saken er ikke bekreftet aktuell i cachen, eller en avstemning er allerede registrert.',
    CASE_UNAVAILABLE:'Sakens aktuelle status kunne ikke bekreftes hos Stortinget.',
    NO_UNAMBIGUOUS_PROPOSAL:'Saken har ikke én entydig, støttet representantforslagskilde. Lovforslag og sammensatte kilder holdes tilbake.',
    SOURCE_UNAVAILABLE_OR_CHANGED:'Kildene ble endret, var utilgjengelige eller kunne ikke bekreftes. Prøv senere.',
    UNSUPPORTED_PROPOSAL_STRUCTURE:'Dokumentets forslagsstruktur kunne ikke avgrenses sikkert.',
  }[result.reason] : null;
  return (
    <div className="mx-auto max-w-4xl space-y-5" lang="nb-NO">
      <a href={routes.adminSak+'?fane=kandidater'} className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">← Til kildebaserte kandidater</a>
      <PageHeader title="Formelle forslag i saken" description="Skrivebeskyttet kildevurdering – ikke ferdige avstemnings- eller bloggutkast." />
      {!result.ok ? (
        <div className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground" role="status">
          <p className="font-semibold text-foreground">Holdes tilbake</p><p className="mt-2">{reason}</p>
        </div>
      ) : (
        <>
          <section className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
            <p className="text-sm font-medium text-muted-foreground">Sak {result.issueId} · {result.sourceTitle}</p>
            <p className="text-2xl font-semibold tabular-nums text-foreground">{result.items.length} identifiserte forslagsavsnitt</p>
            <p className="text-sm text-muted-foreground">Hvert avsnitt er gjengitt ordrett fra den verifiserte kilden. Ett avsnitt kan inneholde flere tiltak. Ingen er godkjent som en avgrenset avstemning, og kilden viser forslagsstillernes forslag – ikke et vedtak eller uavhengige motargumenter.</p>
            <div className="flex flex-wrap gap-4">
              <a href={result.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">Åpne originaldokumentet</a>
              <PublicSiteLink href={routes.sak(result.issueId)} className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">Sakssiden</PublicSiteLink>
            </div>
          </section>
          <ol className="space-y-3">
            {result.items.map((item,index)=>(
              <li key={item.id} className="space-y-2 rounded-2xl border border-border bg-card p-4 sm:p-5">
                <p className="text-xs font-medium text-muted-foreground">Forslagsavsnitt {index+1} · Må vurderes redaksjonelt</p>
                <blockquote className="break-words text-sm leading-relaxed text-foreground">{item.quote}</blockquote>
              </li>
            ))}
          </ol>
          <section className="space-y-2 rounded-2xl border border-border bg-muted/30 p-4 sm:p-5">
            <h2 className="text-base font-semibold">Før vi lager utkast</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Avgrens spørsmålet til ett konkret tiltak.</li>
              <li>Kontroller gjeldende regelverk og beslutningsstatus.</li>
              <li>Avklar berørte grupper, praktiske konsekvenser og kostnader; marker det som er ukjent.</li>
              <li>Innhent selvstendige og kildebelagte argumenter for og imot.</li>
              <li>Lag kunnskapsspørsmål om tiltakets innhold og konsekvenser, ikke om politiske preferanser eller regneferdigheter. Forklar nødvendig informasjon før testen.</li>
            </ul>
            <p className="text-sm font-medium">Ingenting genereres eller publiseres fra denne visningen.</p>
          </section>
        </>
      )}
    </div>
  );
}
