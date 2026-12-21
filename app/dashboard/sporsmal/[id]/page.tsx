import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Calendar, ExternalLink, User } from 'lucide-react';
import { BackButton } from '@/components/dashboard/back-button';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { STORTINGET_ACTIVE_SESSION_ID } from '@/lib/stortinget-config';
import { stortingetReferatPublicUrl } from '@/lib/stortinget-sporsmal/db-types';
import {
  findSporsmalById,
  formatSporsmalDate,
  getSporsmalDetailHeading,
  getSporsmalEmner,
  getSporsmalFraNavn,
  getSporsmalQuestionBody,
  getSporsmalSecondaryStatusLabel,
  isSporsmalBesvart,
  sporsmalTypeLabel,
} from '@/lib/stortinget-sporsmal';
import { buildHenvisningToSakIdIndex, resolveSporsmalSakId } from '@/lib/sporsmal/sak-link';
import { getSporsmalSearchText } from '@/lib/sporsmal/search-text';
import { resolveSporsmalTheme } from '@/lib/sporsmal/themes';
import { getSakerWithCache } from '@/lib/stortinget-saker-cache';
import { routes } from '@/lib/routes';
import { buildPageMetadata, truncateDescription } from '@/lib/seo/metadata';

export const revalidate = 3600;

function SporsmalTextBlock({ label, text }: { label: string; text: string }) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{label}</h2>
      <div className="text-base leading-relaxed text-foreground whitespace-pre-wrap rounded-2xl border border-border bg-muted/30 p-4">
        {text}
      </div>
    </section>
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const result = await findSporsmalById(id, STORTINGET_ACTIVE_SESSION_ID);
  if (!result) {
    return buildPageMetadata({
      title: 'Spørsmål ikke funnet',
      description: 'Dette spørsmålet finnes ikke i Stortingets åpne data for valgt sesjon.',
      canonicalPath: `/dashboard/sporsmal/${id}`,
    });
  }
  const title = getSporsmalDetailHeading(result.item);
  return buildPageMetadata({
    title: truncateDescription(title, 70),
    description: truncateDescription(getSporsmalSearchText(result.item)),
    canonicalPath: `/dashboard/sporsmal/${id}`,
    openGraphType: 'article',
    keywords: ['Stortinget', sporsmalTypeLabel(result.type), resolveSporsmalTheme(result.item)],
  });
}

export default async function SporsmalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await findSporsmalById(id, STORTINGET_ACTIVE_SESSION_ID);

  if (!result) {
    notFound();
  }

  const { item: question, type } = result;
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

  const fullText = getSporsmalSearchText(question);

  const saker = await getSakerWithCache({ includeAll: false, preferDb: true });
  const henvisningIndex = buildHenvisningToSakIdIndex(
    saker.map((sak) => ({ id: sak.id, henvisning: sak.henvisning ?? null })),
  );
  const sakId = resolveSporsmalSakId(fullText, henvisningIndex);

  const answerBadgeClass = besvart
    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
    : 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60';

  return (
    <DashboardPage>
      <BackButton fallbackHref={routes.sporsmal} />

      <article className="bg-card rounded-3xl border border-border p-8 shadow-sm space-y-6">
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand/10 text-brand">
            {sporsmalTypeLabel(type)}
          </span>
          <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-muted text-foreground">
            {theme}
          </span>
          <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${answerBadgeClass}`}>
            {besvart ? 'Besvart' : 'Ubesvart'}
          </span>
          {statusLabel && (
            <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-muted text-foreground border border-border">
              {statusLabel}
            </span>
          )}
        </div>

        <h1 className="text-2xl font-bold text-foreground">{heading}</h1>

        {questionBody ? <SporsmalTextBlock label="Spørsmål" text={questionBody} /> : null}

        {begrunnelse ? <SporsmalTextBlock label="Begrunnelse" text={begrunnelse} /> : null}

        {answerText ? <SporsmalTextBlock label="Svar" text={answerText} /> : null}

        {followups.length > 0 ? (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Replikker og oppfølging
            </h2>
            <ul className="space-y-3">
              {followups.map((entry, index) => {
                const speaker =
                  entry.speaker_name?.trim() || entry.speaker?.trim() || `Replikk ${index + 1}`;
                return (
                  <li
                    key={`${speaker}-${index}`}
                    className="rounded-2xl border border-border bg-muted/30 p-4 space-y-1"
                  >
                    <p className="text-sm font-semibold text-foreground">{speaker}</p>
                    <p className="text-base leading-relaxed text-foreground whitespace-pre-wrap">{entry.text}</p>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {referatId ? <ReferatLink sesjonId={sesjonId} referatId={referatId} /> : null}

        <dl className="grid sm:grid-cols-2 gap-4 text-sm">
          {fraNavn && (
            <div className="flex gap-2">
              <User className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <dt className="text-muted-foreground">Fra</dt>
                <dd className="font-medium text-foreground">
                  {question.sporsmal_fra?.id ? (
                    <Link href={routes.politiker(question.sporsmal_fra.id)} className="hover:text-brand">
                      {fraNavn}
                      {question.sporsmal_fra.parti?.navn ? ` (${question.sporsmal_fra.parti.navn})` : ''}
                    </Link>
                  ) : (
                    fraNavn
                  )}
                </dd>
              </div>
            </div>
          )}
          {question.sporsmal_til_minister_tittel && (
            <div className="flex gap-2">
              <User className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <dt className="text-muted-foreground">Til</dt>
                <dd className="font-medium text-foreground">{question.sporsmal_til_minister_tittel}</dd>
              </div>
            </div>
          )}
          {sendt && (
            <div className="flex gap-2">
              <Calendar className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <dt className="text-muted-foreground">Dato</dt>
                <dd className="font-medium text-foreground">{sendt}</dd>
              </div>
            </div>
          )}
          {besvartDato && (
            <div className="flex gap-2">
              <Calendar className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <dt className="text-muted-foreground">Besvart</dt>
                <dd className="font-medium text-foreground">
                  {besvartDato}
                  {question.besvart_av_minister_tittel ? ` av ${question.besvart_av_minister_tittel}` : ''}
                </dd>
              </div>
            </div>
          )}
        </dl>

        {sakId ? (
          <div>
            <Link
              href={routes.sak(sakId)}
              className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline"
            >
              Se relatert stortingssak →
            </Link>
          </div>
        ) : null}

        {emner.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Emner</p>
            <div className="flex flex-wrap gap-2">
              {emner.map((emne) => (
                <span key={emne} className="inline-flex px-2.5 py-1 rounded-lg bg-muted text-sm text-foreground">
                  {emne}
                </span>
              ))}
            </div>
          </div>
        )}
      </article>
    </DashboardPage>
  );
}

function ReferatLink({ sesjonId, referatId }: { sesjonId: string; referatId: string }) {
  const href = stortingetReferatPublicUrl(sesjonId, referatId);
  return (
    <div>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand hover:underline"
      >
        <ExternalLink className="h-4 w-4" aria-hidden />
        Åpne stortingsreferat på Stortinget.no
      </a>
    </div>
  );
}
