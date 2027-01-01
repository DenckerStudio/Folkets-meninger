import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  Calendar,
  Clock,
  ExternalLink,
  MapPin,
  MessageSquare,
  Users,
} from 'lucide-react';
import { BackButton } from '@/components/dashboard/back-button';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { EmptyState } from '@/components/dashboard/empty-state';
import { loadPublicUserDisplays } from '@/lib/identity/public-user-display';
import { getAnonSupabase } from '@/lib/supabase';
import {
  fetchStortingetHoringById,
  formatDateNb,
  formatHoringDeadlineSummary,
  formatHoringInnspillFristLabel,
  formatStortingetDateTime,
  getDaysUntilHoringDeadline,
  getHoringApplicationDeadline,
  getHoringInnspillDeadline,
  getHoringSkriftligInnspillUrl,
  getHoringStartDate,
  getHoringStatusBadgeClass,
  getHoringStatusKind,
  getHoringStatusLabel,
  getHoringSubtitle,
  getHoringTitle,
  isHoringOpen,
  getLinkHostLabel,
  getStortingetSakUrl,
  isPublicationLinkReachable,
  normalizeStortingetUrl,
} from '@/lib/stortinget-horinger';
import { resolveHearingCommentAuthor } from '@/lib/identity/public-identity';
import { isHearingDeadlineAlertsEnabled } from '@/lib/hearing-deadline-alerts-flag';
import { loadHearingUserInterest } from '@/lib/hearing-interest/service';
import { getUser } from '@/lib/supabase-server';
import { routes } from '@/lib/routes';
import { buildPageMetadata, truncateDescription } from '@/lib/seo/metadata';
import HearingCommentForm from './comment-form';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const hearing = await fetchStortingetHoringById(id).catch(() => null);

  if (!hearing) {
    return buildPageMetadata({
      title: 'Høring ikke funnet',
      description: 'Fant ikke høringen i Stortingets åpne data.',
      canonicalPath: `/dashboard/horinger/${id}`,
      robots: { index: false, follow: false },
    });
  }

  const title = getHoringTitle(hearing);
  const subtitle = getHoringSubtitle(hearing);
  const komite = hearing.komite?.navn;
  const description = truncateDescription(
    [
      subtitle && subtitle !== title ? subtitle : null,
      komite ? `Komité: ${komite}.` : null,
      'Se frister og send innspill på Folkets Meninger.',
    ]
      .filter(Boolean)
      .join(' '),
  );

  return buildPageMetadata({
    title,
    description,
    canonicalPath: `/dashboard/horinger/${id}`,
    openGraphType: 'article',
  });
}

async function getComments(stortingetHearingId: string) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return [];
  }

  const supabase = getAnonSupabase();
  const { data: comments } = await supabase
    .from('hearing_comments')
    .select('id, body, created_at, author_user_id')
    .eq('stortinget_hearing_id', stortingetHearingId)
    .order('created_at', { ascending: true });

  const rows = comments ?? [];
  const authorDisplays = await loadPublicUserDisplays(
    supabase,
    rows.map((c) => c.author_user_id),
  );

  return rows.map((c) => ({
    id: c.id,
    body: c.body,
    createdAt: formatDateNb(new Date(c.created_at)),
    author: resolveHearingCommentAuthor(authorDisplays.get(c.author_user_id) ?? null),
  }));
}

export default async function HoringDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const hearing = await fetchStortingetHoringById(id);

  if (!hearing) {
    notFound();
  }

  const comments = await getComments(String(hearing.id));
  const sessionUser = await getUser();
  const hearingInterest = sessionUser
    ? await loadHearingUserInterest(sessionUser.id, String(hearing.id)).catch(() => ({
        following: false,
        draftOpened: false,
      }))
    : { following: false, draftOpened: false };
  const deadlineAlertsEnabled = isHearingDeadlineAlertsEnabled();
  const innspillDeadline = getHoringInnspillDeadline(hearing);
  const applicationDeadline = getHoringApplicationDeadline(hearing);
  const startDate = getHoringStartDate(hearing);
  const open = isHoringOpen(hearing);
  const kind = getHoringStatusKind(hearing);
  const title = getHoringTitle(hearing);
  const subtitle = getHoringSubtitle(hearing);
  const komite = hearing.komite?.navn ?? 'Ukjent komité';
  const saker = (hearing.horing_sak_info_liste ?? []).filter((sak) => {
    const sakTitle = (sak.sak_tittel ?? sak.sak_korttittel ?? '').trim();
    if (!sakTitle) return true;
    const hearingTitle = title.trim();
    const hearingSubtitle = subtitle?.trim() ?? '';
    return sakTitle !== hearingTitle && sakTitle !== hearingSubtitle;
  });
  const relatedSakLinkChecks = await Promise.all(
    saker.map(async (sak) => {
      const key = String(sak.sak_id ?? sak.sak_tittel ?? '');
      const pubUrl = normalizeStortingetUrl(sak.sak_publikasjon);
      const reachable = pubUrl ? await isPublicationLinkReachable(pubUrl) : false;
      return [
        key,
        reachable && pubUrl ? { url: pubUrl, host: getLinkHostLabel(pubUrl) } : null,
      ] as const;
    }),
  );
  const relatedSakLinkMap = new Map(relatedSakLinkChecks);
  const stortingetHostLabel = getLinkHostLabel('https://www.stortinget.no/');
  const tidspunkter = hearing.horingstidspunkt_liste ?? [];
  const daysLeft = getDaysUntilHoringDeadline(hearing);
  const statusInfo = hearing.status_info_tekst?.trim();
  const skriftligInnspillUrl = getHoringSkriftligInnspillUrl(hearing);

  return (
    <DashboardPage>
      <BackButton fallbackHref={routes.horinger} />

      <div className="bg-card border border-border rounded-3xl p-8 shadow-sm space-y-6">
        <div className="flex flex-wrap gap-2">
          <span
            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${getHoringStatusBadgeClass(kind)}`}
          >
            {getHoringStatusLabel(hearing)}
          </span>
          <span className="text-sm text-muted-foreground">{komite}</span>
          {hearing.skriftlig != null && (
            <span className="text-xs text-muted-foreground">
              {hearing.skriftlig ? 'Skriftlig høring' : 'Muntlig høring'}
            </span>
          )}
        </div>

        <div>
          <h1 className="text-3xl font-bold text-foreground">{title}</h1>
          {subtitle && subtitle !== title ? (
            <p className="mt-2 text-muted-foreground">{subtitle}</p>
          ) : null}
        </div>

        {(() => {
          const fristLabel = formatHoringInnspillFristLabel(hearing);
          if (!fristLabel) return null;
          const past = daysLeft != null && daysLeft < 0;
          return (
            <div
              className={`rounded-xl border px-4 py-3 text-sm ${
                past
                  ? 'border-border bg-muted/40 text-muted-foreground'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100'
              }`}
            >
              <span className="font-medium">{fristLabel}</span>
              {innspillDeadline ? (
                <span className="text-muted-foreground dark:text-emerald-200/80">
                  {' '}
                  · {formatDateNb(innspillDeadline)}
                </span>
              ) : null}
            </div>
          );
        })()}

        {kind === 'planned' ? (
          <div className="rounded-xl border border-sky-200 bg-sky-50 dark:border-sky-900 dark:bg-sky-950/40 px-4 py-3 text-sm text-sky-900 dark:text-sky-100">
            Høringen er planlagt. Frist for innspill og eventuell søknadsfrist publiseres når Stortinget
            oppdaterer høringen.
          </div>
        ) : null}

        {statusInfo ? (
          <p className="text-sm text-muted-foreground border-l-2 border-border pl-4">{statusInfo}</p>
        ) : null}

        <dl className="grid sm:grid-cols-2 gap-4 text-sm">
          <div className="flex gap-2 rounded-xl border border-border bg-muted/30 p-4">
            <Clock className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <dt className="text-muted-foreground">Frist for innspill</dt>
              <dd className="font-medium text-foreground">
                {innspillDeadline ? (
                  <>
                    {formatHoringInnspillFristLabel(hearing) ?? formatDateNb(innspillDeadline)}
                    <span className="block text-xs font-normal text-muted-foreground mt-0.5">
                      {formatDateNb(innspillDeadline)}
                    </span>
                  </>
                ) : (
                  'Ikke publisert'
                )}
              </dd>
            </div>
          </div>
          {!hearing.skriftlig ? (
            <div className="flex gap-2 rounded-xl border border-border bg-muted/30 p-4">
              <Calendar className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <dt className="text-muted-foreground">Søknadsfrist (muntlig deltakelse)</dt>
                <dd className="font-medium text-foreground">
                  {applicationDeadline ? formatDateNb(applicationDeadline) : 'Ikke publisert'}
                </dd>
              </div>
            </div>
          ) : null}
          {startDate && !hearing.skriftlig && tidspunkter.length > 0 ? (
            <div className="flex gap-2 rounded-xl border border-border bg-muted/30 p-4">
              <Calendar className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <dt className="text-muted-foreground">Første høringsdag</dt>
                <dd className="font-medium text-foreground">{formatDateNb(startDate)}</dd>
              </div>
            </div>
          ) : null}
          <div className="flex gap-2 rounded-xl border border-border bg-muted/30 p-4 sm:col-span-2">
            <Users className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <dt className="text-muted-foreground">Oppsummert</dt>
              <dd className="font-medium text-foreground">{formatHoringDeadlineSummary(hearing)}</dd>
            </div>
          </div>
        </dl>

        {tidspunkter.length > 0 && (
          <div>
            <h2 className="text-sm font-semibold text-foreground mb-3">Høringstidspunkter</h2>
            <ul className="space-y-2">
              {tidspunkter.map((tp, i) => (
                <li
                  key={i}
                  className="flex items-start gap-3 rounded-xl border border-border bg-muted/20 p-3 text-sm text-foreground"
                >
                  <MapPin className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                  <span>
                    <span className="font-medium">
                      {formatStortingetDateTime(tp.tidspunkt) ?? 'Ukjent tidspunkt'}
                    </span>
                    {tp.sted ? <span className="text-muted-foreground"> — {tp.sted}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {saker.length > 0 && (
          <div>
            <h2 className="text-sm font-semibold text-foreground mb-3">Relaterte saker</h2>
            <ul className="space-y-3">
              {saker.map((sak) => {
                const link = relatedSakLinkMap.get(String(sak.sak_id ?? sak.sak_tittel ?? ''));
                const stortingetUrl = sak.sak_id ? getStortingetSakUrl(sak.sak_id) : null;
                return (
                  <li key={sak.sak_id ?? sak.sak_tittel} className="rounded-xl border border-border p-4">
                    <p className="font-medium text-foreground">{sak.sak_tittel ?? sak.sak_korttittel}</p>
                    {sak.sak_henvisning && (
                      <p className="text-xs text-muted-foreground mt-1">{sak.sak_henvisning}</p>
                    )}
                    <div className="mt-1 flex flex-wrap gap-x-4">
                      {sak.sak_id && (
                        <Link
                          href={routes.sak(String(sak.sak_id))}
                          className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:text-brand/80"
                        >
                          Se sak i Folkets Meninger
                        </Link>
                      )}
                      {stortingetUrl && (
                        <a
                          href={stortingetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
                        >
                          {stortingetHostLabel ?? 'stortinget.no'}
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {link?.url ? (
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
                        >
                          {link.host ? `På ${link.host}` : 'Åpne publikasjon'}
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-3">
          <p className="text-sm text-muted-foreground">
            Innspill her er offentlige og viser fornavn og etternavn. De sendes ikke automatisk til
            Stortinget.
          </p>
          {open && innspillDeadline ? (
            <>
              <a
                href={skriftligInnspillUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-foreground px-4 text-sm font-medium text-background hover:opacity-90 sm:w-auto"
              >
                Send innspill til Stortinget
                <ExternalLink className="w-4 h-4" />
              </a>
              <p className="text-xs text-muted-foreground">Åpner høringsinnspill på stortinget.no.</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Det er ikke bekreftet en åpen innspillsfrist for denne høringen.
            </p>
          )}
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
          <MessageSquare className="w-5 h-5" />
          Innspill i Folkets Meninger ({comments.length})
        </h2>

        {comments.length === 0 ? (
          <EmptyState
            compact
            title="Ingen innspill ennå"
            description={
              open
                ? 'Vær den første til å dele din mening. Innspill her er offentlige og sendes ikke til Stortinget.'
                : 'Ingen har delt innspill på denne høringen.'
            }
          />
        ) : (
          <div className="space-y-3">
            {comments.map((comment) => (
              <article key={comment.id} className="bg-card border border-border rounded-xl p-4">
                {comment.author ? (
                  <p className="mb-2 text-sm font-semibold text-foreground">{comment.author.name}</p>
                ) : null}
                <p className="text-foreground text-sm whitespace-pre-wrap">{comment.body}</p>
                <p className="text-xs text-muted-foreground mt-2">{comment.createdAt}</p>
              </article>
            ))}
          </div>
        )}

        {open ? (
          <HearingCommentForm
            stortingetHearingId={String(hearing.id)}
            initialFollowing={hearingInterest.following}
            deadlineAlertsEnabled={deadlineAlertsEnabled}
          />
        ) : (
          <p className="text-sm text-muted-foreground text-center py-4 rounded-xl border border-border bg-muted/20">
            {kind === 'planned'
              ? 'Du kan gi innspill her når høringen åpner og frist er publisert.'
              : 'Denne høringen tar ikke lenger imot innspill.'}
          </p>
        )}
      </section>
    </DashboardPage>
  );
}
