import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ExternalLink, MessageSquare } from 'lucide-react';
import { BackButton } from '@/components/dashboard/back-button';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { HearingDetailOverview } from '@/components/horinger/hearing-detail-overview';
import { hearingRelatedCases } from '@/lib/horinger/display';
import { loadPublicUserDisplays } from '@/lib/identity/public-user-display';
import { getAnonSupabase } from '@/lib/supabase';
import {
  fetchStortingetHoringById,
  formatDateNb,
  getHoringStatusKind,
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
      'Se frister, saksdokumenter og hvordan du kan bidra.',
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
    return null;
  }

  const supabase = getAnonSupabase();
  const { data: comments, error } = await supabase
    .from('hearing_comments')
    .select('id, body, created_at, author_user_id')
    .eq('stortinget_hearing_id', stortingetHearingId)
    .order('created_at', { ascending: true });

  if (error || comments == null) return null;
  const rows = comments;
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

  const commentRows = await getComments(String(hearing.id));
  const comments = commentRows ?? [];
  const sessionUser = await getUser();
  const hearingInterest = sessionUser
    ? await loadHearingUserInterest(sessionUser.id, String(hearing.id)).catch(() => ({
        following: false,
        draftOpened: false,
      }))
    : { following: false, draftOpened: false };
  const deadlineAlertsEnabled = isHearingDeadlineAlertsEnabled();
  const now = new Date();
  const open = isHoringOpen(hearing, now);
  const kind = getHoringStatusKind(hearing, now);
  const saker = hearingRelatedCases(hearing);
  const relatedSakLinkChecks = await Promise.all(
    saker.map(async (sak) => {
      const key = sak.key;
      const pubUrl = normalizeStortingetUrl(sak.sak_publikasjon);
      const reachable = pubUrl ? await isPublicationLinkReachable(pubUrl) : false;
      return [
        key,
        reachable && pubUrl ? { url: pubUrl, host: getLinkHostLabel(pubUrl) } : null,
      ] as const;
    }),
  );
  const relatedSakLinkMap = new Map(relatedSakLinkChecks);
  const linkedSaker = saker.filter((sak) => sak.sak_id || relatedSakLinkMap.get(sak.key));
  const stortingetHostLabel = getLinkHostLabel('https://www.stortinget.no/');
  return (
    <DashboardPage className="space-y-5 sm:space-y-6">
      <BackButton fallbackHref={routes.horinger} />
      <HearingDetailOverview hearing={hearing} now={now} />

      {linkedSaker.length > 0 && (
          <section aria-labelledby="hearing-documents">
            <SurfaceCard padded={false} className="p-4 sm:p-6">
            <h2 id="hearing-documents" className="mb-3 text-base font-semibold">Saker og dokumenter</h2>
            <ul className="divide-y divide-border">
              {linkedSaker.map((sak) => {
                const link = relatedSakLinkMap.get(sak.key);
                const stortingetUrl = sak.sak_id ? getStortingetSakUrl(sak.sak_id) : null;
                return (
                  <li key={sak.key} className="py-3 first:pt-0 last:pb-0">
                    <p className="break-words font-medium text-foreground">{sak.title}</p>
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
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden />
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
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden />
                        </a>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
            </SurfaceCard>
          </section>
      )}

      <section id="innspill-fm" className="scroll-mt-6 space-y-3" aria-labelledby="local-hearing-discussion">
        <div>
          <h2 id="local-hearing-discussion" className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <MessageSquare className="h-5 w-5" aria-hidden />
            Innspill i Folkets Meninger{commentRows ? ` (${comments.length})` : ''}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">Offentlig samtale på plattformen, ikke en innsending til Stortinget.</p>
        </div>
        {open ? (
          <HearingCommentForm
            stortingetHearingId={String(hearing.id)}
            initialFollowing={hearingInterest.following}
            deadlineAlertsEnabled={deadlineAlertsEnabled}
          />
        ) : (
          <p className="rounded-xl border border-border bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
            {kind === 'planned'
              ? 'Du kan gi innspill her når høringen åpner og frist er publisert.'
              : 'Denne høringen tar ikke lenger imot innspill.'}
          </p>
        )}
        {commentRows === null ? (
          <p role="status" className="text-sm text-muted-foreground">Innspill kunne ikke hentes akkurat nå.</p>
        ) : comments.length > 0 ? (
          <div className="space-y-2">
            {comments.map((comment) => (
              <article key={comment.id}>
                <SurfaceCard padded={false} className="p-4">
                  <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    {comment.author ? <p className="text-sm font-semibold text-foreground">{comment.author.name}</p> : null}
                    <p className="text-xs text-muted-foreground">{comment.createdAt}</p>
                  </div>
                  <p className="whitespace-pre-wrap break-words text-sm text-foreground">{comment.body}</p>
                </SurfaceCard>
              </article>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{open ? 'Ingen innspill ennå.' : 'Ingen innspill ble publisert her.'}</p>
        )}
      </section>
    </DashboardPage>
  );
}
