import Link from 'next/link';
import { adminHubRoutes, godkjenningHref } from '@/lib/admin/hub-routes';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import { getStortingetHoringPageUrl, getStortingetSakUrl } from '@/lib/stortinget-horinger';
import { routes } from '@/lib/routes';
import { loadOfficialEditorialCandidates } from '@/lib/admin/editorial-insight/load-official-candidates';
import { QuietDisclosure } from '@/components/ui/quiet-disclosure';
import { canReviewPendingBlogCandidate } from '@/lib/admin/editorial-insight/pending-case-review';
import type { LinkedBlogCoverage, OfficialEditorialCandidate } from '@/lib/admin/editorial-insight/official-candidates';

function coverageLabel(coverage: LinkedBlogCoverage | null) {
  if (!coverage) return 'Bloggdekning ikke verifisert.';
  const parts = [
    coverage.recentPublished ? `${coverage.recentPublished} publisert siste 60 dager` : '',
    coverage.olderPublished ? `${coverage.olderPublished} eldre publisert` : '',
    coverage.pending ? `${coverage.pending} aktivt utkast` : '',
    coverage.expired ? `${coverage.expired} utløpt utkast (vurder arkivet)` : '',
    coverage.rejected ? `${coverage.rejected} avvist` : '',
    coverage.unknown ? `${coverage.unknown} uavklart status` : '',
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Ingen eksplisitt koblet bloggpost funnet. Kontroller også temadekningen.';
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat('nb-NO', { dateStyle: 'medium', timeZone: 'Europe/Oslo' }).format(new Date(date));
}

function CandidateList({ candidates }: { candidates: readonly OfficialEditorialCandidate[] }) {
  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-card">
      {candidates.map(candidate => (
        <li key={`${candidate.kind}:${candidate.id}`} className="flex min-w-0 flex-col gap-2 p-4">
          <div className="min-w-0">
            <p className="font-medium text-foreground">{candidate.title}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {candidate.kind === 'hearing' ? 'Høring · Registrert frist' : 'Sak · Sist oppdatert'} {formatDate(candidate.date)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{coverageLabel(candidate.coverage)}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <PublicSiteLink href={candidate.kind === 'hearing' ? routes.horing(candidate.id) : routes.sak(candidate.id)}
              className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">
              Åpne {candidate.kind === 'hearing' ? 'høring' : 'sak'}
            </PublicSiteLink>
            <a href={candidate.kind === 'hearing' ? getStortingetHoringPageUrl(candidate.id) : getStortingetSakUrl(candidate.id)}
              target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm text-brand hover:underline">
              Stortinget
            </a>
            {canReviewPendingBlogCandidate(candidate) && (
              <a href={adminHubRoutes.innsikt+'/kilde/'+candidate.id}
                className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">
                Vurder artikkelkandidat
              </a>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function CandidateGroup({ title, candidates }: { title: string; candidates: OfficialEditorialCandidate[] }) {
  const visible = candidates.slice(0, 6);
  const remaining = candidates.slice(6);
  return (
    <section className="min-w-0 space-y-3" aria-label={title}>
      <h3 className="text-base font-semibold text-foreground">{title} ({candidates.length})</h3>
      {visible.length > 0 ? <CandidateList candidates={visible} /> : (
        <p className="text-sm text-muted-foreground">Ingen kandidater i dette utvalget.</p>
      )}
      {remaining.length > 0 ? (
        <QuietDisclosure title={`Vis ${remaining.length} flere ${title.toLowerCase()}`}>
          <CandidateList candidates={remaining} />
        </QuietDisclosure>
      ) : null}
    </section>
  );
}

export async function OfficialCandidatesSection() {
  const data = await loadOfficialEditorialCandidates();
  return (
    <section className="space-y-3" aria-labelledby="official-editorial-candidates">
      <div>
        <h2 id="official-editorial-candidates" className="text-lg font-semibold text-foreground">Redaksjonelle muligheter fra Stortinget</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Nyere saksdata og registrerte høringsfrister kan gi gode forklaringssaker, også uten høye lesertall.
          Utvalget bygger på lagrede offentlige data, ikke på antatte politiske holdninger.
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Saker oppdatert siste 30 dager (opptil 60), og aktive høringer med registrert frist de neste
          14 dagene (opptil 40, synket siste tre dager). Sjekk Stortingets opplysninger før en artikkel skrives.
        </p>
      </div>
      {(!data.casesAvailable || !data.hearingsAvailable || !data.coverageAvailable) && (
        <p className="rounded-lg border border-border p-3 text-sm text-muted-foreground" role="status">
          {!data.casesAvailable ? 'Saksdata kunne ikke hentes. ' : ''}
          {!data.hearingsAvailable ? 'Høringsdata kunne ikke hentes. ' : ''}
          {!data.coverageAvailable ? 'Bloggdekning kunne ikke verifiseres. ' : ''}
          Utvalget er ikke fullstendig.
        </p>
      )}
      {data.candidates.length ? (
        <>
          <p className="text-xs text-muted-foreground">
            {data.candidates.length} kandidater i utvalget. Se saker og høringer separat; øvrige treff kan foldes ut.
            Manglende kobling betyr ikke nødvendigvis at temaet er udekket.
          </p>
          <div className="grid gap-5 lg:grid-cols-2">
            <CandidateGroup title="Saker" candidates={data.candidates.filter(item => item.kind === 'case')} />
            <CandidateGroup title="Høringer" candidates={data.candidates.filter(item => item.kind === 'hearing')} />
          </div>
        </>
      ) : (
        <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">
          Ingen kandidater funnet i dette avgrensede utvalget. Dette sier ikke at alle gode temaer er dekket.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Kun redaksjonelle forslag. Ingen artikler opprettes eller publiseres her.
      </p>
      <Link href={godkjenningHref('blogginnlegg')} className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">
        Se bloggutkast og arkiv
      </Link>
    </section>
  );
}
