'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BackButton } from '@/components/dashboard/back-button';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { EmptyState } from '@/components/dashboard/empty-state';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { OpinionStorageConsent } from '@/components/opinions/opinion-storage-consent';
import { OpinionInnspillPanel } from '@/components/opinions/opinion-innspill-panel';
import { OpinionReportButton } from '@/components/opinions/opinion-report-button';
import { OpinionShareButton } from '@/components/opinions/opinion-share-button';
import { OpinionAuthorLabel } from '@/components/opinions/opinion-author-label';
import { OpinionPointsList } from '@/components/opinions/opinion-points-list';
import { StanceExpandModal } from '@/components/opinions/stance-expand-modal';
import { useAuth } from '@/hooks/use-auth';
import type { OpinionInnspillHearingLink } from '@/lib/innspill/types';
import { addStanceCount, emptyStanceCounts, formatOpinionDate, stanceLabel, STANCE_VISUAL } from '@/lib/opinions/labels';
import { OPINION_REPLY_BODY_MIN, type OpinionDetail, type OpinionStance } from '@/lib/opinions/types';
import { routes } from '@/lib/routes';
import { formatNumber } from '@/lib/utils';
import { GlossaryRichText } from '@/components/glossary/glossary-rich-text';

type OpinionInnspillView = {
  status: string | null;
  supportCount: number;
  supportThreshold: number;
  packagedAt: string | null;
  hearing: OpinionInnspillHearingLink | null;
  endorsedByViewer: boolean;
};

type OpinionDetailClientProps = {
  opinion: OpinionDetail;
  isAuthor: boolean;
  innspill: OpinionInnspillView;
};

export function OpinionDetailClient({ opinion, isAuthor, innspill }: OpinionDetailClientProps) {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [error, setError] = useState('');
  const [consentFor, setConsentFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const visual = STANCE_VISUAL[opinion.stance];
  const viewerReply = user && opinion.viewerReply?.authorUserId === user.id ? opinion.viewerReply : null;
  const viewerIsAuthor = authLoading ? isAuthor : Boolean(user && user.id === opinion.authorUserId);
  const replyCounts = emptyStanceCounts();
  for (const reply of opinion.replies) addStanceCount(replyCounts, reply.stance);

  const submit = async (stance: OpinionStance, body: string) => {
    if (authLoading) return;
    if (!user) {
      router.push(`${routes.login}?next=${encodeURIComponent(routes.opinion(opinion.id))}`);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/opinions/${opinion.id}/stance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stance, body }),
      });
      const data = (await res.json()) as { error?: string; code?: string };
      if (!res.ok) {
        if (res.status === 403 && data.code === 'POLITICAL_CONSENT_REQUIRED') {
          setConsentFor(user.id);
          return;
        }
        setError(data.error || 'Kunne ikke lagre svaret');
        return;
      }
      router.refresh();
    } catch {
      setError('En feil oppstod');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardPage className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <BackButton fallbackHref={routes.folketsMeninger} />
        <OpinionShareButton opinion={opinion} label="Del" />
      </div>

      <article>
        <SurfaceCard padded={false} className="overflow-hidden">
          <div className="space-y-3 p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
                style={{
                  backgroundColor: visual.bg,
                  color: visual.fg,
                  boxShadow: opinion.stance === 'blank' ? `inset 0 0 0 1px ${visual.ring}` : undefined,
                }}
              >
                {stanceLabel(opinion.stance)}
              </span>
              {opinion.stortingetIssueId ? (
                <Link
                  href={routes.sak(opinion.stortingetIssueId)}
                  className="inline-flex min-h-11 items-center break-words rounded-lg bg-brand/10 px-2.5 py-0.5 text-xs font-medium text-brand hover:bg-brand/15"
                >
                  {opinion.issueTitle ?? `Sak ${opinion.stortingetIssueId}`}
                </Link>
              ) : null}
              <span className="text-xs text-muted-foreground">{formatOpinionDate(opinion.createdAt)}</span>
            </div>
            <h1 className="break-words text-2xl font-bold tracking-tight text-foreground">{opinion.title}</h1>
            <OpinionAuthorLabel opinion={opinion} />
            <OpinionPointsList points={opinion.points} />
            {opinion.body.trim() ? (
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                <GlossaryRichText text={opinion.body} />
              </p>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">Ingen begrunnelse lagt til.</p>
            )}
          </div>
          <div className="border-t border-border px-4 pt-3 sm:px-6">
            <h2 className="text-sm font-semibold text-foreground">Standpunkt i svarene</h2>
            <p className="mt-1 text-xs text-muted-foreground">Viser svar på innlegget, ikke standpunktet i selve innlegget.</p>
          </div>
          <div className="grid grid-cols-3 text-center text-sm">
            <div className="bg-brand-accent-soft px-3 py-3">
              <p className="font-semibold text-brand-accent">Imot</p>
              <p className="text-muted-foreground">{formatNumber(replyCounts.imot)}</p>
            </div>
            <div className="px-3 py-3">
              <p className="font-semibold text-foreground">Blank</p>
              <p className="text-muted-foreground">{formatNumber(replyCounts.blank)}</p>
            </div>
            <div className="bg-brand-soft px-3 py-3">
              <p className="font-semibold text-brand">For</p>
              <p className="text-muted-foreground">{formatNumber(replyCounts.for)}</p>
            </div>
          </div>
        </SurfaceCard>
      </article>

      <OpinionInnspillPanel
        opinionId={opinion.id}
        issueId={opinion.stortingetIssueId}
        isAuthor={viewerIsAuthor}
        status={innspill.status}
        supportCount={innspill.supportCount}
        supportThreshold={innspill.supportThreshold}
        hearing={innspill.hearing}
        endorsedByViewer={innspill.endorsedByViewer}
        packagedAt={innspill.packagedAt}
      />

      <section className="space-y-3" aria-labelledby="opinion-reply-heading">
        <h2 id="opinion-reply-heading" className="text-lg font-semibold text-foreground">Hva mener du?</h2>
        {!viewerIsAuthor ? <p className="text-sm text-muted-foreground">Del standpunktet ditt og begrunn hvorfor. Du kan oppdatere svaret ditt senere.</p> : null}
        {viewerIsAuthor ? (
          <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
            Dette er din mening. Andre kan svare For, Blank eller Imot her.
          </p>
        ) : (
          <StanceExpandModal
            key={JSON.stringify([opinion.id, user?.id ?? null, viewerReply?.id ?? null, viewerReply?.updatedAt ?? null])}
            minLength={OPINION_REPLY_BODY_MIN}
            submitLabel={viewerReply ? 'Oppdater begrunnelse' : 'Publiser begrunnelse'}
            onSubmit={submit}
            busy={busy}
            disabled={authLoading}
            error={error}
            consentPrompt={user && consentFor === user.id ? (
              <OpinionStorageConsent key={user.id} userId={user.id} onAccepted={() => setConsentFor(null)} onCancel={() => setConsentFor(null)} />
            ) : null}
            initialStance={viewerReply?.stance ?? null}
            initialBody={viewerReply?.body ?? ''}
            allowBlank
          />
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-foreground">
          Begrunnelser ({formatNumber(opinion.replies.length)})
        </h2>
        {opinion.replies.length === 0 ? (
          <EmptyState
            compact
            title="Ingen har svart ennå"
            description="Vær den første til å si For, Blank eller Imot."
          />
        ) : (
          <ul className="space-y-3">
            {opinion.replies.map((reply) => {
              const replyVisual = STANCE_VISUAL[reply.stance];
              return (
                <li key={reply.id}>
                  <SurfaceCard padded={false} className="p-4 sm:p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
                        style={{
                          backgroundColor: replyVisual.bg,
                          color: replyVisual.fg,
                          boxShadow: reply.stance === 'blank' ? `inset 0 0 0 1px ${replyVisual.ring}` : undefined,
                        }}
                      >
                        {stanceLabel(reply.stance)}
                      </span>
                      <span className="text-sm font-medium text-foreground">
                        {reply.authorName ?? 'Innbygger'}
                      </span>
                      <span className="text-xs text-muted-foreground">{formatOpinionDate(reply.createdAt)}</span>
                      {!isAuthor || reply.authorUserId !== opinion.authorUserId ? (
                        <OpinionReportButton targetType="citizen_opinion_reply" targetId={reply.id} />
                      ) : null}
                    </div>
                    <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
                      <GlossaryRichText text={reply.body} />
                    </p>
                  </SurfaceCard>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </DashboardPage>
  );
}
