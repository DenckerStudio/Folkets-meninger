'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState, useTransition } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { BlogDraftEditPanel } from '@/components/admin/blog-draft-edit-panel';
import { BlogArticleBody } from '@/components/blog/blog-article-body';
import { ContentFeedbackPanel } from '@/components/admin/content-feedback-panel';
import { RedaksjonspultFaktakvitteringPanel } from '@/components/admin/redaksjonspult-faktakvittering-panel';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import type { EditorialReviewDetail } from '@/lib/admin/redaksjonspult/review-detail';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { parseEditorialQueueItemKey } from '@/lib/admin/redaksjonspult/types';
import type { BlogDraftEditSaved } from '@/lib/admin/blog-draft-edit';
import { routes } from '@/lib/routes';
import { FormbricksPollDraftEditor } from '@/components/admin/formbricks-poll-draft-editor';
import { AdminMobileGodkjennAvvisBar } from '@/components/admin/admin-mobile-godkjenn-avvis-bar';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

export function RedaksjonspultGjennomgangClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const itemKey = searchParams.get('item')?.trim() ?? '';
  const [detail, setDetail] = useState<EditorialReviewDetail | null>(null);
  const [editEnabled, setEditEnabled] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();

  const load = useCallback(() => {
    if (!itemKey) {
      setError('Velg et utkast fra redaksjonskøen.');
      setDetail(null);
      return;
    }
    startTransition(async () => {
      setError('');
      const res = await fetch(`/api/admin/redaksjonspult/review?item=${encodeURIComponent(itemKey)}`);
      const json = (await res.json()) as {
        detail?: EditorialReviewDetail;
        editEnabled?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setDetail(null);
        setError(typeof json.error === 'string' ? json.error : 'Kunne ikke laste utkastet.');
        return;
      }
      setDetail(json.detail ?? null);
      setEditEnabled(json.editEnabled === true);
    });
  }, [itemKey]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch when item key changes
    load();
  }, [load]);

  const runBlogReviewState = (reviewState: 'til_vurdering' | 'avvist') => {
    startTransition(async () => {
      setMessage('');
      setError('');
      const res = await fetch('/api/admin/redaksjonspult/review', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item: itemKey, action: 'set_review_state', reviewState }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(typeof json.error === 'string' ? json.error : 'Kunne ikke oppdatere status.');
        return;
      }
      setMessage(reviewState === 'til_vurdering' ? 'Markert klar til vurdering.' : 'Utkastet er avvist.');
      load();
    });
  };

  const parsedKey = parseEditorialQueueItemKey(itemKey);

  if (!itemKey) {
    return (
      <p className="text-sm text-muted-foreground">
        Åpne et utkast fra{' '}
        <Link href={adminHubRoutes.godkjenning} className="text-brand hover:underline">
          Redaksjonspulten
        </Link>
        .
      </p>
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      <Link
        href={adminHubRoutes.godkjenning}
        className={cn(
          'inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand hover:underline',
          VURDER_FOCUS_RING,
        )}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Tilbake til Redaksjonspulten
      </Link>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-sm text-emerald-700 dark:text-emerald-400" role="status">
          {message}
        </p>
      ) : null}

      {pending && !detail ? (
        <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Laster gjennomgang…
        </p>
      ) : null}

      {detail?.kind === 'blog' ? (
        <div className="grid min-w-0 gap-6 lg:grid-cols-2 lg:items-start">
          <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4">
            <header className="space-y-1">
              <h1 className="text-xl font-bold text-foreground">{detail.draft.title}</h1>
              <p className="text-sm text-muted-foreground">
                Bloggutkast · side ved side med faktakvittering
              </p>
            </header>
            {editing && editEnabled ? (
              <BlogDraftEditPanel
                draft={{
                  id: detail.draft.id,
                  title: detail.draft.title,
                  excerpt: detail.draft.excerpt,
                  bodyMarkdown: detail.draft.bodyMarkdown,
                  sources: detail.draft.sources,
                  updatedAt: detail.draft.updatedAt,
                }}
                onCancel={() => setEditing(false)}
                onUserEdit={() => undefined}
                onSaved={(_saved: BlogDraftEditSaved) => {
                  setEditing(false);
                  setMessage('Endringene er lagret.');
                  load();
                }}
              />
            ) : (
              <div className="space-y-4">
                {detail.draft.excerpt ? (
                  <p className="text-sm text-muted-foreground">{detail.draft.excerpt}</p>
                ) : null}
                <div className="rounded-xl border border-border bg-muted/20 p-4">
                  <BlogArticleBody markdown={detail.draft.bodyMarkdown} />
                </div>
                {editEnabled ? (
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className={cn(
                      'inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted/40',
                      VURDER_FOCUS_RING,
                    )}
                  >
                    Rediger utkast
                  </button>
                ) : null}
              </div>
            )}
            <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:flex-wrap">
              <button
                type="button"
                disabled={pending}
                onClick={() => runBlogReviewState('til_vurdering')}
                className={cn(
                  'inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted/40 disabled:opacity-50',
                  VURDER_FOCUS_RING,
                )}
              >
                Sett klar til vurdering
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => runBlogReviewState('avvist')}
                className={cn(
                  'inline-flex min-h-11 items-center justify-center rounded-xl border border-destructive/40 px-4 py-2.5 text-sm font-medium text-destructive hover:bg-destructive/5 disabled:opacity-50',
                  VURDER_FOCUS_RING,
                )}
              >
                Forkast / arkiver
              </button>
            </div>
            <ContentFeedbackPanel
              contentType="blog_post"
              contentId={detail.draft.id}
              contentSubjectTitle={detail.draft.title}
              title="Godkjenn eller be om revidering"
              description="Godkjenning publiserer manuelt i bloggen. Avvisning lagrer tilbakemelding og markerer utkastet avvist."
              onSkip={() => router.push(adminHubRoutes.godkjenning)}
              onSaved={() => {
                setMessage('Takk, vurderingen er lagret.');
                router.push(adminHubRoutes.godkjenning);
              }}
            />
          </section>
          <aside className="min-w-0 rounded-2xl border border-border bg-card p-4">
            <RedaksjonspultFaktakvitteringPanel
              parsed={detail.factReceiptParsed}
              sourceLinks={detail.draft.sources}
            />
          </aside>
        </div>
      ) : null}

      {detail?.kind === 'debate' ? (
        <DebateReview detail={detail} itemKey={itemKey} onRefresh={load} />
      ) : null}

      {detail?.kind === 'issue' ? (
        <IssueReview detail={detail} onRefresh={load} />
      ) : null}

      {detail?.kind === 'formbricksPollSuggestion' ? (
        <FormbricksPollSuggestionReview detail={detail} onRefresh={load} />
      ) : null}

      {detail?.kind === 'poll' ? (
        <PollReview detail={detail} onRefresh={load} />
      ) : null}

      {parsedKey ? (
        <p className="text-xs text-muted-foreground">
          Nøkkel: <code>{parsedKey.contentType}</code> / {parsedKey.contentId}
        </p>
      ) : null}
    </div>
  );
}

function DebateReview(props: {
  detail: Extract<EditorialReviewDetail, { kind: 'debate' }>;
  itemKey: string;
  onRefresh: () => void;
}) {
  const { detail } = props;
  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-2 lg:items-start">
      <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4">
        <h1 className="text-xl font-bold text-foreground">{detail.title ?? 'Debattutkast'}</h1>
        {detail.topicLabel ? (
          <p className="text-sm text-muted-foreground">Tema: {detail.topicLabel}</p>
        ) : null}
        {detail.excerpt ? <p className="text-sm text-muted-foreground">{detail.excerpt}</p> : null}
        {detail.bodyMarkdown ? (
          <DraftMarkdownPre>{detail.bodyMarkdown}</DraftMarkdownPre>
        ) : (
          <p className="text-sm text-muted-foreground">Ingen brødtekst er lagret.</p>
        )}
        <p className="text-sm text-muted-foreground">
          Full redaksjonell flyt for debatt finnes under Research. Handlinger her er manuelle og
          utløser ikke auto-publisering.
        </p>
        <Link
          href={routes.adminResearchDebateDrafts}
          className={cn(
            'inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline',
            VURDER_FOCUS_RING,
          )}
        >
          Åpne debattutkast i Research
        </Link>
      </section>
      <aside className="min-w-0 rounded-2xl border border-border bg-card p-4">
        <RedaksjonspultFaktakvitteringPanel
          parsed={{ kind: 'plain', text: `Kildeetikett: ${detail.sourceLabel}`, extractedUrls: [] }}
          sourceLinks={[]}
        />
      </aside>
    </div>
  );
}

function IssueReview(props: {
  detail: Extract<EditorialReviewDetail, { kind: 'issue' }>;
  onRefresh: () => void;
}) {
  const { row } = props.detail;
  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-2 lg:items-start">
      <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4">
        <h1 className="text-xl font-bold text-foreground">{row.issueTitle ?? row.issueId}</h1>
        <PublicSiteLink href={routes.sak(row.issueId)} className="text-sm text-brand hover:underline">
          Vis sak på nettsiden
        </PublicSiteLink>
        <dl className="space-y-2 text-sm">
          {row.qualityReason ? (
            <DraftMetaRow label="Kvalitet" value={row.qualityReason} />
          ) : null}
          {row.neutralityReason ? (
            <DraftMetaRow label="Nøytralitet" value={row.neutralityReason} />
          ) : null}
          {row.seoDescription ? (
            <DraftMetaRow label="Foreslått SEO" value={row.seoDescription} />
          ) : null}
          {row.tags?.length ? (
            <DraftMetaRow label="Tagger" value={row.tags.join(', ')} />
          ) : null}
        </dl>
        <IssuePublishControls issueId={row.issueId} published={row.published} onDone={props.onRefresh} />
      </section>
      <aside className="min-w-0 rounded-2xl border border-border bg-card p-4">
        <RedaksjonspultFaktakvitteringPanel parsed={{ kind: 'empty' }} />
      </aside>
    </div>
  );
}

function IssuePublishControls(props: {
  issueId: string;
  published: boolean;
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  const toggle = (published: boolean) => {
    startTransition(async () => {
      setError('');
      const res = await fetch('/api/admin/issue-content-drafts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ issueId: props.issueId, published }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(typeof json.error === 'string' ? json.error : 'Kunne ikke oppdatere.');
        return;
      }
      props.onDone();
    });
  };

  return (
    <div className="space-y-2 border-t border-border pt-4" data-testid="admin-sak-gjennomgang-publish">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <button
        type="button"
        disabled={pending || props.published}
        onClick={() => toggle(true)}
        className={cn(
          'hidden min-h-11 items-center justify-center rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-brand-foreground hover:opacity-90 disabled:opacity-50 md:inline-flex',
          VURDER_FOCUS_RING,
        )}
      >
        Godkjenn SEO/publisering
      </button>
      <AdminMobileGodkjennAvvisBar
        disabled={pending || props.published}
        godkjennLabel="Godkjenn"
        avvisLabel="Avvis"
        onGodkjenn={() => toggle(true)}
        onAvvis={() => toggle(false)}
      />
    </div>
  );
}

function FormbricksPollSuggestionReview(props: {
  detail: Extract<EditorialReviewDetail, { kind: 'formbricksPollSuggestion' }>;
  onRefresh: () => void;
}) {
  const { detail } = props;
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const runAction = (action: 'approve' | 'dismiss') => {
    startTransition(async () => {
      setError('');
      setMessage('');
      const res = await fetch('/api/admin/formbricks/poll-suggestions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: detail.suggestionId, action }),
      });
      const json = (await res.json()) as { error?: string; pollId?: string };
      if (!res.ok) {
        setError(typeof json.error === 'string' ? json.error : 'Handlingen feilet.');
        return;
      }
      if (action === 'approve') {
        setMessage(
          json.pollId
            ? `Utkast opprettet (${json.pollId}). Publiseres ikke automatisk.`
            : 'Utkast opprettet. Publiseres ikke automatisk.',
        );
      } else {
        setMessage('Forslaget er avvist.');
      }
      props.onRefresh();
    });
  };

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-2 lg:items-start">
      <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Formbricks-forslag
        </p>
        <p className="text-sm text-muted-foreground">Undersøkelse: {detail.surveyName}</p>
        <FormbricksPollDraftEditor
          initial={{
            headline: detail.suggestedTitle,
            question: detail.suggestedQuestion,
            summary: detail.themeSummary,
          }}
          onSave={async (values) => {
            const res = await fetch('/api/admin/formbricks/poll-suggestions', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                id: detail.suggestionId,
                action: 'update',
                fields: values,
              }),
            });
            const json = (await res.json()) as { error?: string };
            if (!res.ok) {
              return {
                ok: false,
                error: typeof json.error === 'string' ? json.error : 'Kunne ikke lagre.',
              };
            }
            props.onRefresh();
            return { ok: true };
          }}
        />
        {detail.responseSampleCount > 0 ? (
          <p className="text-xs text-muted-foreground">
            Basert på {detail.responseSampleCount} svar i perioden (aggregert, ikke sitater).
          </p>
        ) : null}
        <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:flex-wrap">
          {error ? <p className="w-full text-sm text-destructive">{error}</p> : null}
          {message ? <p className="w-full text-sm text-emerald-800 dark:text-emerald-200">{message}</p> : null}
          <button
            type="button"
            disabled={pending}
            onClick={() => runAction('approve')}
            className={cn(
              'inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-brand-foreground hover:opacity-90 disabled:opacity-50',
              VURDER_FOCUS_RING,
            )}
          >
            Godkjenn som utkast
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => runAction('dismiss')}
            className={cn(
              'inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted/40 disabled:opacity-50',
              VURDER_FOCUS_RING,
            )}
          >
            Avvis forslag
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          Godkjenning oppretter kun et upublisert avstemningsutkast. Bare admin kan publisere
          avstemninger.
        </p>
      </section>
      <aside className="min-w-0 rounded-2xl border border-border bg-card p-4">
        <RedaksjonspultFaktakvitteringPanel parsed={{ kind: 'empty' }} />
      </aside>
    </div>
  );
}

function PollReview(props: {
  detail: Extract<EditorialReviewDetail, { kind: 'poll' }>;
  onRefresh: () => void;
}) {
  const { detail } = props;
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  const runPollAction = (action: 'publish' | 'archive') => {
    startTransition(async () => {
      setError('');
      const res = await fetch('/api/admin/polls', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: detail.pollId, action }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(typeof json.error === 'string' ? json.error : 'Handlingen feilet.');
        return;
      }
      props.onRefresh();
    });
  };

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-2 lg:items-start">
      <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4">
        {detail.editableFormbricksDraft ? (
          <FormbricksPollDraftEditor
            initial={{
              headline: detail.headline ?? '',
              question: detail.title,
              summary: detail.neutralSummary,
            }}
            onSave={async (values) => {
              const res = await fetch('/api/admin/polls', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  id: detail.pollId,
                  action: 'update_draft',
                  fields: values,
                }),
              });
              const json = (await res.json()) as { error?: string };
              if (!res.ok) {
                return {
                  ok: false,
                  error: typeof json.error === 'string' ? json.error : 'Kunne ikke lagre.',
                };
              }
              props.onRefresh();
              return { ok: true };
            }}
          />
        ) : (
          <>
            <h1 className="text-xl font-bold text-foreground">{detail.title}</h1>
            {detail.neutralSummary ? (
              <p className="text-sm text-muted-foreground">{detail.neutralSummary}</p>
            ) : null}
          </>
        )}
        {detail.issueId ? (
          <Link
            href={routes.adminSakPoll(detail.issueId)}
            className="text-sm font-medium text-brand hover:underline"
          >
            Åpne sak-avstemning i admin
          </Link>
        ) : null}
        <PollDraftActions
          pending={pending}
          error={error}
          onPublish={() => runPollAction('publish')}
          onArchive={() => runPollAction('archive')}
        />
      </section>
      <aside className="min-w-0 rounded-2xl border border-border bg-card p-4">
        <RedaksjonspultFaktakvitteringPanel
          parsed={{ kind: 'empty' }}
          sourceLinks={detail.sourceUrls.map((url, index) => ({
            label: `Kilde ${index + 1}`,
            url,
          }))}
        />
      </aside>
    </div>
  );
}

function DraftMarkdownPre({ children }: { children: string }) {
  return (
    <pre className="max-h-[28rem] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-muted/20 p-4 text-sm text-foreground">
      {children}
    </pre>
  );
}

function DraftMetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-medium text-foreground">{label}</dt>
      <dd className="mt-0.5 text-muted-foreground">{value}</dd>
    </div>
  );
}

function PollDraftActions(props: {
  pending: boolean;
  error: string;
  onPublish: () => void;
  onArchive: () => void;
}) {
  return (
    <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:flex-wrap">
      {props.error ? <p className="w-full text-sm text-destructive">{props.error}</p> : null}
      <button
        type="button"
        disabled={props.pending}
        onClick={props.onPublish}
        className={cn(
          'inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-brand-foreground hover:opacity-90 disabled:opacity-50',
          VURDER_FOCUS_RING,
        )}
      >
        Godkjenn og publiser avstemning
      </button>
      <button
        type="button"
        disabled={props.pending}
        onClick={props.onArchive}
        className={cn(
          'inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted/40 disabled:opacity-50',
          VURDER_FOCUS_RING,
        )}
      >
        Arkiver utkast
      </button>
    </div>
  );
}