import React from 'react';
import { QuietDisclosure } from '@/components/ui/quiet-disclosure';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import { routes } from '@/lib/routes';
import { loadSourcePollCandidates } from '@/lib/admin/poll-threshold/load-source-candidates';
import { SOURCE_VERIFY_LIMIT, type SourcePollReviewCandidate } from '@/lib/admin/poll-threshold/source-candidates';

function dateLabel(value: string, withTime = false) {
  return new Intl.DateTimeFormat('nb-NO', {
    dateStyle: 'medium', ...(withTime ? { timeStyle: 'short' } : {}), timeZone: 'Europe/Oslo',
  }).format(new Date(value));
}

function SourceCandidateList({ candidates }: { candidates: SourcePollReviewCandidate[] }) {
  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-card">
      {candidates.map(candidate => (
        <li key={candidate.issueId} className="space-y-2 p-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-border px-2.5 py-1 font-medium text-muted-foreground">Til kildevurdering</span>
            <span className="font-medium text-foreground">{candidate.evidenceScore}/5 kildepoeng</span>
          </div>
          <h3 className="break-words text-base font-semibold text-foreground">{candidate.title}</h3>
          <p className="text-sm text-muted-foreground">
            Sak {candidate.issueId} · Under behandling (bekreftet hos Stortinget)
          </p>
          <p className="text-xs text-muted-foreground">
            {candidate.officialUpdatedAt
              ? `Oppdatert hos Stortinget ${dateLabel(candidate.officialUpdatedAt)}.`
              : 'Offisiell oppdateringsdato er ikke kjent.'}
            {' '}Registrert oppdatering i vår cache {dateLabel(candidate.cachedUpdatedAt)} (ikke en verifisert offisiell dato).
          </p>
          <ul className="space-y-1 text-xs text-muted-foreground">
            {candidate.evidence.map(item => <li key={item.label}>+{item.points} · {item.label}</li>)}
          </ul>
          {candidate.verifiedHearings.length ? (
            <ul className="space-y-1 text-sm">
              {candidate.verifiedHearings.map(hearing => (
                <li key={hearing.id}>
                  <a href={hearing.officialUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-brand hover:underline">
                    Høring {hearing.id} – innspillsfrist {dateLabel(hearing.deadline, true)}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="text-xs text-muted-foreground">
            Registrerte mediekoblinger siste 14 dager: {candidate.recordedMedia.count} treff / {candidate.recordedMedia.domainCount} nettverter.
            Ikke faktasjekket og gir ingen poeng.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {/* Full navigation, no automatic Next prefetch of official documents. */}
            <a href={routes.adminSak+'/kilde/'+candidate.issueId} className="inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-sm font-medium text-brand hover:bg-muted/40">
              Se formelle forslag
            </a>
            <a href={candidate.officialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">
              Offisiell sak hos Stortinget
            </a>
            <PublicSiteLink href={routes.sak(candidate.issueId)} className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">
              Åpne saken i appen
            </PublicSiteLink>
          </div>
        </li>
      ))}
    </ul>
  );
}

export async function SourcePollCandidatesSection() {
  const result = await loadSourcePollCandidates();
  return (
    <section className="space-y-4" aria-labelledby="source-poll-review-title">
      <header>
        <h2 id="source-poll-review-title" className="text-lg font-semibold">Kildebaserte forslag til avstemning</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Separat, skrivebeskyttet arbeidsliste for redaksjonell kildevurdering. Den ordinære organiske terskelregelen står uendret.
          Forslagene her er ikke kvalifisert for automatisk utkast, varsling eller publisering.
        </p>
      </header>
      <QuietDisclosure title="Slik avgrenses og rangeres forslagene">
        <p className="text-sm text-muted-foreground">
          Saker registrert som oppdatert i vår cache de siste 30 dagene, uten en registrert avstemning, undersøkes med en fersk, eksakt saksdetalj fra Stortinget.
          Cache-datoen avgrenser utvalget, men bekrefter ikke når Stortinget oppdaterte saken.
          Aktive høringer teller bare når innspillsfrist og saks-ID-er er verifisert hos Stortinget. Opptil {SOURCE_VERIFY_LIMIT} saker
          undersøkes per visning; alle statuser for eksisterende avstemninger kontrolleres. Ufullstendige oppslag, ukjent status og
          uverifiserte kilder holdes tilbake. Høringer uten bekreftet sakskobling gir ikke et avstemningsforslag.
        </p>
        <ul className="space-y-1 text-sm text-muted-foreground">
          <li>1 poeng: Eksakt sak med bekreftet offisiell status under behandling.</li>
          <li>+1: Bekreftet offisiell oppdatering siste 7 dager. Ukjent dato gir ingen aktualitetspoeng.</li>
          <li>+2: Eksakt koblet aktiv høring med innspillsfrist neste 14 dager.</li>
          <li>+1: Slik innspillsfrist neste 7 dager.</li>
        </ul>
        <p className="text-sm text-muted-foreground">
          Poengene beskriver kun kildegrunnlag og aktualitet, ikke folkemeningen, kontrovers eller sannsynlighet for oppslutning.
          Registrerte mediekoblinger vises for undersøkelse, men gir ingen poeng. Ingen individuelle brukeropplysninger benyttes.
        </p>
      </QuietDisclosure>
      {!result.ok ? (
        <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground" role="status">
          Datagrunnlaget eller kontrollen av eksisterende avstemninger er ufullstendig. Ingen forslag vises før oppslaget kan verifiseres.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {result.cachedCaseCount} nyere saker i cache · {result.existingPollCaseCount} med eksisterende avstemning · {result.cachedHearingCount} kommende aktive høringer i cache.
            {' '}Sist kontrollert {dateLabel(result.checkedAt, true)}.
          </p>
          <p className="text-xs text-muted-foreground">
            {result.unlinkedHearingCount} høringer uten registrert sakskobling · {result.unverifiedHearingCaseCount} saker holdt tilbake på grunn av uverifisert høringskobling
            {' '}· {result.unverifiedIssueCount} saker uten verifisert aktuell saksstatus · {result.unexaminedCaseCount} saker ikke undersøkt i denne avgrensede visningen.
          </p>
          {result.candidates.length ? (
            <>
              <p className="text-sm font-medium text-foreground">{result.candidates.length} forslag til manuell kildevurdering.</p>
              <SourceCandidateList candidates={result.candidates.slice(0, 6)} />
              {result.candidates.length > 6 ? (
                <QuietDisclosure title={`Vis ${result.candidates.length - 6} flere forslag`}>
                  <SourceCandidateList candidates={result.candidates.slice(6)} />
                </QuietDisclosure>
              ) : null}
            </>
          ) : (
            <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
              Ingen verifiserte forslag i denne avgrensede kontrollen. Dette betyr ikke at alle saker er dekket.
            </p>
          )}
        </>
      )}
    </section>
  );
}
