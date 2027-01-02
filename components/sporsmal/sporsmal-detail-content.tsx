import Link from 'next/link';
import { Calendar, ExternalLink, User } from 'lucide-react';
import { BackButton } from '@/components/dashboard/back-button';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { STORTINGET_ACTIVE_SESSION_ID } from '@/lib/stortinget-config';
import { stortingetReferatPublicUrl } from '@/lib/stortinget-sporsmal/db-types';
import { stortingetSkriftligSporsmalPublicUrl } from '@/lib/stortinget-sporsmal/public-url';
import {
  formatSporsmalDate,
  getSporsmalDetailHeading,
  getSporsmalEmner,
  getSporsmalFraNavn,
  getSporsmalQuestionBody,
  getSporsmalSecondaryStatusLabel,
  isSporsmalBesvart,
  sporsmalTypeLabel,
  type StortingetSporsmal,
} from '@/lib/stortinget-sporsmal';
import type { SporsmalType } from '@/lib/stortinget';
import { resolveSporsmalTheme } from '@/lib/sporsmal/themes';
import { routes } from '@/lib/routes';

function SporsmalTextBlock({ label, text, missing }: { label: string; text?: string; missing?: string }) {
  return (
    <section aria-label={label} className="min-w-0">
      <SurfaceCard padded={false} className="min-w-0 space-y-3 p-4 sm:p-6">
        <h2 className="text-lg font-semibold text-foreground">{label}</h2>
        {text ? (
          <p className="max-w-prose whitespace-pre-wrap break-words text-base leading-relaxed text-foreground">{text}</p>
        ) : (
          <p className="text-sm leading-relaxed text-muted-foreground">{missing}</p>
        )}
      </SurfaceCard>
    </section>
  );
}

const sourceLinkClass = 'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm font-medium text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring hover:border-brand/40 hover:bg-muted/40';

export function SporsmalDetailContent({
  question, type, sakId,
}: {
  question: StortingetSporsmal;
  type: SporsmalType;
  sakId: string | null;
}) {
  const heading = getSporsmalDetailHeading(question);
  const questionBody = getSporsmalQuestionBody(question);
  const fraNavn = getSporsmalFraNavn(question);
  const emner = getSporsmalEmner(question);
  const theme = resolveSporsmalTheme(question);
  const besvart = isSporsmalBesvart(question);
  const sendt = formatSporsmalDate(question.sendt_dato) ?? formatSporsmalDate(question.datert_dato);
  const besvartDato = formatSporsmalDate(question.besvart_dato);
  const statusLabel = getSporsmalSecondaryStatusLabel(question.status, { besvart });
  const begrunnelse = question.begrunnelse?.trim();
  const answerText = question.answer_text?.trim();
  const followups = question.followups ?? [];
  const referatId = question.referat_id?.trim();
  const sesjonId = question.sesjon_id ?? STORTINGET_ACTIVE_SESSION_ID;
  // The existing written-question source contract uses the Stortinget numeric qnid.
  // Oral/interpellation IDs are not interchangeable with that URL.
  const writtenId = String(question.id ?? '');
  const writtenHref = type === 'skriftligesporsmal' && /^[1-9]\d*$/.test(writtenId)
    ? stortingetSkriftligSporsmalPublicUrl(writtenId)
    : null;
  const referatHref = referatId ? stortingetReferatPublicUrl(sesjonId, referatId) : null;

  const answerBadgeClass = besvart
    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
    : 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60';

  return (
    <DashboardPage className="mx-auto min-w-0 max-w-5xl">
      <BackButton fallbackHref={routes.sporsmal} />
      <article className="min-w-0 space-y-5 sm:space-y-6">
        <header className="min-w-0">
          <SurfaceCard padded={false} className="space-y-4 p-4 sm:p-6">
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-brand/10 px-2.5 py-1 text-xs font-semibold text-brand">{sporsmalTypeLabel(type)}</span>
              <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground">{theme}</span>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${answerBadgeClass}`}>{besvart ? 'Besvart' : 'Ubesvart'}</span>
              {statusLabel && <span className="rounded-full border border-border bg-muted px-2.5 py-1 text-xs font-medium text-foreground">{statusLabel}</span>}
            </div>
            <h1 className="break-words text-2xl font-bold leading-tight text-foreground sm:text-3xl">{heading}</h1>
            {(fraNavn || question.sporsmal_til_minister_tittel || sendt || besvartDato) ? (
              <dl className="grid min-w-0 gap-3 border-t border-border pt-4 text-sm sm:grid-cols-2">
                {fraNavn && (
                  <div className="flex min-w-0 items-start gap-2">
                    <User className="size-4 shrink-0 text-muted-foreground mt-0.5" aria-hidden />
                    <div className="min-w-0">
                      <dt className="text-muted-foreground">Fra</dt>
                      <dd className="break-words font-medium text-foreground">
                        {question.sporsmal_fra?.id ? (
                          <Link href={routes.politiker(question.sporsmal_fra.id)} className="inline-flex min-h-11 items-center hover:text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                            {fraNavn}{question.sporsmal_fra.parti?.navn ? ` (${question.sporsmal_fra.parti.navn})` : ''}
                          </Link>
                        ) : fraNavn}
                      </dd>
                    </div>
                  </div>
                )}
                {question.sporsmal_til_minister_tittel && (
                  <div className="flex min-w-0 items-start gap-2">
                    <User className="size-4 shrink-0 text-muted-foreground mt-0.5" aria-hidden />
                    <div className="min-w-0">
                      <dt className="text-muted-foreground">Til</dt>
                      <dd className="break-words font-medium text-foreground">{question.sporsmal_til_minister_tittel}</dd>
                    </div>
                  </div>
                )}
                {sendt && (
                  <div className="flex min-w-0 items-start gap-2">
                    <Calendar className="size-4 shrink-0 text-muted-foreground mt-0.5" aria-hidden />
                    <div>
                      <dt className="text-muted-foreground">Dato</dt>
                      <dd className="font-medium text-foreground">{sendt}</dd>
                    </div>
                  </div>
                )}
                {besvartDato && (
                  <div className="flex min-w-0 items-start gap-2">
                    <Calendar className="size-4 shrink-0 text-muted-foreground mt-0.5" aria-hidden />
                    <div className="min-w-0">
                      <dt className="text-muted-foreground">Besvart</dt>
                      <dd className="break-words font-medium text-foreground">
                        {besvartDato}{question.besvart_av_minister_tittel ? ` av ${question.besvart_av_minister_tittel}` : ''}
                      </dd>
                    </div>
                  </div>
                )}
              </dl>
            ) : null}
            <div className="border-t border-border pt-4">
              <p className="text-xs font-medium text-muted-foreground">Kilde: Stortingets åpne data · sesjon {sesjonId}</p>
              {(writtenHref || referatHref || sakId) ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {writtenHref && (
                    <a href={writtenHref} target="_blank" rel="noopener noreferrer" className={sourceLinkClass}>
                      Se spørsmålet på Stortinget.no <ExternalLink className="size-4 shrink-0" aria-hidden />
                    </a>
                  )}
                  {referatHref && (
                    <a href={referatHref} target="_blank" rel="noopener noreferrer" className={sourceLinkClass}>
                      Åpne stortingsreferat på Stortinget.no <ExternalLink className="size-4 shrink-0" aria-hidden />
                    </a>
                  )}
                  {sakId && <Link href={routes.sak(sakId)} className={sourceLinkClass}>Se relatert stortingssak →</Link>}
                </div>
              ) : null}
            </div>
          </SurfaceCard>
        </header>

        <SporsmalTextBlock label="Spørsmål" text={questionBody} missing="Spørsmålsteksten er ikke tilgjengelig her." />
        {begrunnelse ? <SporsmalTextBlock label="Begrunnelse" text={begrunnelse} /> : null}
        <SporsmalTextBlock
          label="Svar"
          text={answerText}
          missing={besvart
            ? 'Spørsmålet er registrert som besvart, men svarteksten er ikke tilgjengelig her.'
            : 'Svartekst er ikke tilgjengelig her.'}
        />
        {followups.length > 0 ? (
          <section aria-label="Replikker og oppfølging">
            <SurfaceCard padded={false} className="space-y-4 p-4 sm:p-6">
              <h2 className="text-lg font-semibold text-foreground">Replikker og oppfølging</h2>
              <ol className="divide-y divide-border">
                {followups.map((entry, index) => {
                  const speaker = entry.speaker_name?.trim() || entry.speaker?.trim() || `Replikk ${index + 1}`;
                  return (
                    <li key={`${speaker}-${index}`} className="min-w-0 space-y-2 py-4 first:pt-0 last:pb-0">
                      <p className="break-words text-sm font-semibold text-foreground">{speaker}</p>
                      <p className="max-w-prose whitespace-pre-wrap break-words text-base leading-relaxed text-foreground">{entry.text}</p>
                    </li>
                  );
                })}
              </ol>
            </SurfaceCard>
          </section>
        ) : null}
        {emner.length > 0 ? (
          <section aria-label="Emner" className="space-y-2">
            <h2 className="text-sm font-semibold text-foreground">Emner</h2>
            <div className="flex flex-wrap gap-2">
              {emner.map((emne, index) => <span key={`${emne}-${index}`} className="break-words rounded-lg bg-muted px-2.5 py-1 text-sm text-foreground">{emne}</span>)}
            </div>
          </section>
        ) : null}
      </article>
    </DashboardPage>
  );
}
