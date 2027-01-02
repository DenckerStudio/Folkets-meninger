'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, useTransition, type ReactNode } from 'react';
import { ArrowLeft, Download, Loader2 } from 'lucide-react';
import { AdminMobileDraftActions } from '@/components/admin/admin-mobile-draft-actions';
import { AdminMobileGodkjennAvvisBar } from '@/components/admin/admin-mobile-godkjenn-avvis-bar';
import { Checkbox } from '@/components/ui/checkbox';
import { buttonVariants } from '@/components/ui/button';
import type { AiSummaryReviewItem } from '@/lib/admin/ai-summary-review';
import type { WakeupReportDraftRow } from '@/lib/admin/wakeup-reports/service';
import type { IssueTranslationAdminRow } from '@/lib/issue-translations/admin-service';
import type { SiteFeedbackAdminRow } from '@/lib/admin/site-feedback/types';
import { formatSuggestedCategory } from '@/lib/admin/site-feedback/suggestion-display';
import { BlogEvidenceReview } from '@/components/admin/blog-evidence-review';
import { BlogDraftEditPanel } from '@/components/admin/blog-draft-edit-panel';
import { BlogArticleBody } from '@/components/blog/blog-article-body';
import { ContentFeedbackPanel } from '@/components/admin/content-feedback-panel';
import { RedaksjonspultFaktakvitteringPanel } from '@/components/admin/redaksjonspult-faktakvittering-panel';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import type { EditorialReviewDetail } from '@/lib/admin/redaksjonspult/review-detail';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import {
  parseEditorialQueueItemKey,
  parseOversettelseQueueContentId,
} from '@/lib/admin/redaksjonspult/types';
import type { BlogDraftEditSaved } from '@/lib/admin/blog-draft-edit';
import { routes } from '@/lib/routes';
import { FormbricksPollDraftEditor } from '@/components/admin/formbricks-poll-draft-editor';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import {
  defaultGodkjenningClientApiPaths,
  type GodkjenningClientApiPaths,
} from '@/lib/admin/godkjenning/api-paths';
import {
  finishAdminJsonAction,
  runAdminJsonAction,
} from '@/lib/admin/godkjenning/client-json-action';
import { PublishingDraftGodkjenningReview } from '@/components/admin/publishing-studio/publishing-draft-godkjenning-review';
import { BlogApprovalChannelDraftsPanel } from '@/components/admin/blog-approval-channel-drafts-panel';
import type { BlogApprovalDraftSource } from '@/lib/admin/blog-approval-channel-draft-source';
import { cn } from '@/lib/utils';

const EDITORIAL_REVIEW_TYPES = new Set([
  'blogginnlegg',
  'om-folkets-meninger',
  'debattutkast',
  'sak-utkast',
  'avstemningsutkast',
]);

type GodkjenningReviewPaneProps = {
  itemKey: string;
  apiPaths?: GodkjenningClientApiPaths;
  showBackLink?: boolean;
  showBackOnMobile?: boolean;
  onClose?: () => void;
  onQueueRefresh?: () => void;
};

export function GodkjenningReviewPane({
  itemKey,
  apiPaths = defaultGodkjenningClientApiPaths,
  showBackLink = false,
  showBackOnMobile = false,
  onClose,
  onQueueRefresh,
}: GodkjenningReviewPaneProps) {
  const router = useRouter();
  const [detail, setDetail] = useState<EditorialReviewDetail | null>(null);
  const [summaryItem, setSummaryItem] = useState<AiSummaryReviewItem | null>(null);
  const [translationItem, setTranslationItem] = useState<IssueTranslationAdminRow | null>(null);
  const [wakeupRow, setWakeupRow] = useState<WakeupReportDraftRow | null>(null);
  const [innspillRow, setInnspillRow] = useState<SiteFeedbackAdminRow | null>(null);
  const [publishingReviewKey, setPublishingReviewKey] = useState<{
    contentType: 'some-utkast' | 'nyhetsbrev-utkast';
    contentId: string;
  } | null>(null);
  const [editEnabled, setEditEnabled] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(false);
  const [blogChannelFollowUp, setBlogChannelFollowUp] = useState<BlogApprovalDraftSource | null>(
    null,
  );
  const [pending, startTransition] = useTransition();

  const channelDraftsApiPath = apiPaths.contentFeedback.includes('/api/e2e/')
    ? '/api/e2e/godkjenning-queue/blog-channel-drafts'
    : '/api/admin/blog-approval/channel-drafts';

  const parsedKey = parseEditorialQueueItemKey(itemKey);

  const afterSaved = useCallback(() => {
    onQueueRefresh?.();
    if (onClose) {
      onClose();
      return;
    }
    router.replace(adminHubRoutes.godkjenning, { scroll: false });
  }, [onClose, onQueueRefresh, router]);

  const load = useCallback(() => {
    if (!itemKey) {
      setError('Velg et utkast fra utkastkøen.');
      setDetail(null);
      setSummaryItem(null);
      setTranslationItem(null);
      setWakeupRow(null);
      setInnspillRow(null);
      setPublishingReviewKey(null);
      setBlogChannelFollowUp(null);
      return;
    }
    const key = parseEditorialQueueItemKey(itemKey);
    if (!key) {
      setError('Ugyldig utkastnøkkel.');
      return;
    }

    startTransition(async () => {
      setError('');
      setDetail(null);
      setSummaryItem(null);
      setTranslationItem(null);
      setWakeupRow(null);
      setInnspillRow(null);
      setPublishingReviewKey(null);
      setBlogChannelFollowUp(null);

      if (key.contentType === 'some-utkast' || key.contentType === 'nyhetsbrev-utkast') {
        setPublishingReviewKey({ contentType: key.contentType, contentId: key.contentId });
        return;
      }

      if (key.contentType === 'sammendrag') {
        const res = await fetch(apiPaths.aiSummaries);
        const json = (await res.json()) as { summaries?: AiSummaryReviewItem[]; error?: string };
        if (!res.ok) {
          setError(typeof json.error === 'string' ? json.error : 'Kunne ikke laste sammendraget.');
          return;
        }
        const row = (json.summaries ?? []).find((item) => item.issueId === key.contentId) ?? null;
        if (!row) {
          setError('Fant ikke sammendraget.');
          return;
        }
        setSummaryItem(row);
        return;
      }

      if (key.contentType === 'oversettelse') {
        const parts = parseOversettelseQueueContentId(key.contentId);
        if (!parts) {
          setError('Ugyldig oversettelses-id.');
          return;
        }
        const res = await fetch(apiPaths.issueTranslations);
        const json = (await res.json()) as {
          items?: IssueTranslationAdminRow[];
          error?: string;
        };
        if (!res.ok) {
          setError(typeof json.error === 'string' ? json.error : 'Kunne ikke laste oversettelsen.');
          return;
        }
        const row =
          (json.items ?? []).find(
            (item) => item.issueId === parts.issueId && item.lang === parts.lang,
          ) ?? null;
        if (!row) {
          setError('Fant ikke oversettelsen.');
          return;
        }
        setTranslationItem(row);
        return;
      }

      if (key.contentType === 'vekkerklokke-rapport') {
        const res = await fetch(
          `/api/admin/wakeup-reports/${encodeURIComponent(key.contentId)}`,
        );
        const json = (await res.json()) as { row?: WakeupReportDraftRow; error?: string };
        if (!res.ok) {
          setError(typeof json.error === 'string' ? json.error : 'Kunne ikke laste rapportutkastet.');
          return;
        }
        setWakeupRow(json.row ?? null);
        return;
      }

      if (key.contentType === 'innspill-forslag') {
        const res = await fetch(
          `/api/admin/innspill?id=${encodeURIComponent(key.contentId)}&status=ny`,
        );
        const json = (await res.json()) as {
          item?: SiteFeedbackAdminRow;
          error?: string;
        };
        if (!res.ok) {
          setError(typeof json.error === 'string' ? json.error : 'Kunne ikke laste innspillet.');
          return;
        }
        if (!json.item) {
          setError('Fant ikke innspill-forslaget.');
          return;
        }
        setInnspillRow(json.item);
        return;
      }

      if (!EDITORIAL_REVIEW_TYPES.has(key.contentType)) {
        setError('Utkasttypen støttes ikke i gjennomgang ennå.');
        return;
      }

      const res = await fetch(`${apiPaths.review}?item=${encodeURIComponent(itemKey)}`);
      const json = (await res.json()) as {
        detail?: EditorialReviewDetail;
        editEnabled?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setError(typeof json.error === 'string' ? json.error : 'Kunne ikke laste utkastet.');
        return;
      }
      setDetail(json.detail ?? null);
      setEditEnabled(json.editEnabled === true);
    });
  }, [apiPaths.aiSummaries, apiPaths.issueTranslations, apiPaths.review, itemKey]);

  const refreshQueueOnly = useCallback(() => {
    onQueueRefresh?.();
  }, [onQueueRefresh]);

  const refreshDetailAndQueue = useCallback(() => {
    load();
    onQueueRefresh?.();
  }, [load, onQueueRefresh]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch when item key changes
    load();
  }, [load]);

  const runBlogReviewState = (reviewState: 'til_vurdering' | 'avvist') => {
    startTransition(async () => {
      setMessage('');
      setError('');
      const result = await runAdminJsonAction<{ error?: string }>(
        apiPaths.review,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ item: itemKey, action: 'set_review_state', reviewState }),
        },
        'Kunne ikke oppdatere status.',
      );
      finishAdminJsonAction(result, {
        setError,
        onQueueRefresh: refreshQueueOnly,
        onSuccess: () => {
          setMessage(
            reviewState === 'til_vurdering' ? 'Markert klar til vurdering.' : 'Utkastet er avvist.',
          );
          refreshDetailAndQueue();
        },
      });
    });
  };

  if (!itemKey) {
    return (
      <p className="text-sm text-muted-foreground" data-testid="godkjenning-review-empty">
        Velg et utkast i listen for forhåndsvisning og faktakvittering.
      </p>
    );
  }

  return (
    <div className="min-w-0 space-y-4 pb-2 max-lg:pb-0" data-testid="godkjenning-review-pane">
      {showBackLink ? (
        <Link
          href={adminHubRoutes.godkjenning}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand hover:underline',
            VURDER_FOCUS_RING,
          )}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Tilbake til utkastkøen
        </Link>
      ) : onClose ? (
        <button
          type="button"
          onClick={onClose}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand hover:underline',
            VURDER_FOCUS_RING,
          )}
          data-testid="godkjenning-back-to-list"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {showBackOnMobile ? (
            <>
              <span className="lg:hidden">Tilbake til listen</span>
              <span className="hidden lg:inline">Lukk forhåndsvisning</span>
            </>
          ) : (
            'Lukk forhåndsvisning'
          )}
        </button>
      ) : null}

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

      {pending &&
      !detail &&
      !summaryItem &&
      !translationItem &&
      !wakeupRow &&
      !innspillRow &&
      !publishingReviewKey ? (
        <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Laster gjennomgang…
        </p>
      ) : null}

      {publishingReviewKey ? (
        <PublishingDraftGodkjenningReview
          contentType={publishingReviewKey.contentType}
          contentId={publishingReviewKey.contentId}
          onSaved={afterSaved}
          onQueueRefresh={refreshQueueOnly}
        />
      ) : null}

      {summaryItem ? (
        <SummaryQueueReview
          item={summaryItem}
          contentFeedbackApiPath={apiPaths.contentFeedback}
          onQueueRefresh={refreshQueueOnly}
          onSaved={() => {
            load();
            afterSaved();
          }}
        />
      ) : null}

      {translationItem ? (
        <TranslationQueueReview
          item={translationItem}
          issueTranslationsApi={apiPaths.issueTranslations}
          onSaved={afterSaved}
          onQueueRefresh={refreshQueueOnly}
        />
      ) : null}

      {wakeupRow ? <WakeupQueueReview row={wakeupRow} /> : null}

      {innspillRow ? (
        <InnspillQueueReview
          row={innspillRow}
          onSaved={refreshDetailAndQueue}
          onQueueRefresh={refreshQueueOnly}
        />
      ) : null}

      {detail?.kind === 'blog' && detail.contentType === 'om-folkets-meninger' ? (
        <OmFmBlogQueueReview
          draft={detail.draft}
          aboutBlogPendingApi={apiPaths.aboutBlogPending}
          onDone={refreshDetailAndQueue}
          onSaved={afterSaved}
          onQueueRefresh={refreshQueueOnly}
        />
      ) : null}

      {detail?.kind === 'blog' && detail.contentType !== 'om-folkets-meninger' ? (
        <div className="@container/blog-review min-w-0 space-y-4">
          <header className="space-y-1">
            <h1 className="break-words text-xl font-bold text-foreground">{detail.draft.title}</h1>
            <p className="text-sm text-muted-foreground">Bloggutkast · vurder kildene og innholdet</p>
          </header>
          <div className="grid min-w-0 gap-4 @2xl/blog-review:grid-cols-2 @2xl/blog-review:items-start">
          <aside className="min-w-0 @2xl/blog-review:col-start-2 @2xl/blog-review:row-start-1">
            <BlogEvidenceReview
              parsed={detail.factReceiptParsed}
              sourceLinks={detail.draft.sources}
              rawReceipt={detail.draft.factReceipt}
            />
          </aside>
          <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4 @2xl/blog-review:col-start-1 @2xl/blog-review:row-start-1">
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
            {blogChannelFollowUp ? (
              <BlogApprovalChannelDraftsPanel
                draft={blogChannelFollowUp}
                channelDraftsApiPath={channelDraftsApiPath}
                onQueueRefresh={refreshQueueOnly}
                onDone={afterSaved}
              />
            ) : (
              <ContentFeedbackPanel
                contentType="blog_post"
                contentId={detail.draft.id}
                contentSubjectTitle={detail.draft.title}
                contentFeedbackApiPath={apiPaths.contentFeedback}
                onQueueRefresh={refreshQueueOnly}
                title="Godkjenn eller be om revidering"
                description="Godkjenning publiserer manuelt i bloggen. Avvisning lagrer tilbakemelding og markerer utkastet avvist."
                deferCloseOnApprove
                onSkip={() => afterSaved()}
                onApproved={() => {
                  setMessage('Bloggutkastet er godkjent.');
                  setBlogChannelFollowUp({
                    id: detail.draft.id,
                    slug: detail.draft.slug,
                    title: detail.draft.title,
                    excerpt: detail.draft.excerpt,
                    bodyMarkdown: detail.draft.bodyMarkdown,
                    factReceipt: detail.draft.factReceipt,
                  });
                }}
              />
            )}
          </section>
          </div>
        </div>
      ) : null}

      {detail?.kind === 'debate' ? (
        <DebateReview detail={detail} itemKey={itemKey} onRefresh={load} />
      ) : null}

      {detail?.kind === 'issue' ? (
        <IssueReview
          detail={detail}
          issueContentDraftsApi={apiPaths.issueContentDrafts}
          onRefresh={refreshDetailAndQueue}
          onSaved={afterSaved}
          onQueueRefresh={refreshQueueOnly}
        />
      ) : null}

      {detail?.kind === 'formbricksPollSuggestion' ? (
        <FormbricksPollSuggestionReview
          detail={detail}
          onRefresh={refreshDetailAndQueue}
          onQueueRefresh={refreshQueueOnly}
        />
      ) : null}

      {detail?.kind === 'poll' ? (
        <PollReview
          detail={detail}
          onRefresh={refreshDetailAndQueue}
          onQueueRefresh={refreshQueueOnly}
        />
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
  issueContentDraftsApi: string;
  onRefresh: () => void;
  onSaved: () => void;
  onQueueRefresh: () => void;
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
        <IssuePublishControls
          issueId={row.issueId}
          published={row.published}
          seoDescription={row.seoDescription}
          issueContentDraftsApi={props.issueContentDraftsApi}
          onDone={props.onRefresh}
          onSaved={props.onSaved}
          onQueueRefresh={props.onQueueRefresh}
        />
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
  seoDescription: string | null;
  issueContentDraftsApi: string;
  onDone: () => void;
  onSaved: () => void;
  onQueueRefresh: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const canPublish = Boolean(props.seoDescription?.trim());

  const toggle = (published: boolean) => {
    startTransition(async () => {
      setError('');
      const result = await runAdminJsonAction<{ error?: string }>(
        props.issueContentDraftsApi,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ issueId: props.issueId, published }),
        },
        'Kunne ikke oppdatere.',
      );
      finishAdminJsonAction(result, {
        setError,
        onQueueRefresh: props.onQueueRefresh,
        onSuccess: () => {
          props.onDone();
          if (published) props.onSaved();
        },
      });
    });
  };

  const dismiss = () => {
    startTransition(async () => {
      setError('');
      const result = await runAdminJsonAction<{ error?: string }>(
        props.issueContentDraftsApi,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'dismiss_queue', issueId: props.issueId }),
        },
        'Kunne ikke avvise.',
      );
      finishAdminJsonAction(result, {
        setError,
        onQueueRefresh: props.onQueueRefresh,
        onSuccess: props.onSaved,
      });
    });
  };

  const seoCheckbox = (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-foreground">
      <input
        type="checkbox"
        className="h-5 w-5 shrink-0 rounded border-border"
        checked={props.published}
        disabled={pending || !canPublish}
        onChange={(event) => toggle(event.target.checked)}
      />
      <span>Publiser SEO-beskrivelse på sakssiden</span>
    </label>
  );

  const desktopActions = (
    <div className="space-y-3">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {seoCheckbox}
      {!canPublish ? (
        <p className="text-sm text-muted-foreground">
          Legg inn SEO-utkast via jobben før publisering er mulig.
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending || props.published || !canPublish}
          onClick={() => toggle(true)}
          className={cn(
            'inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-brand-foreground hover:opacity-90 disabled:opacity-50',
            VURDER_FOCUS_RING,
          )}
        >
          Godkjenn SEO
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={dismiss}
          className={cn(
            'inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted/40 disabled:opacity-50',
            VURDER_FOCUS_RING,
          )}
        >
          Avvis utkast
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-2 border-t border-border pt-4">
      <div className="hidden md:block">{desktopActions}</div>
      <div className="md:hidden">
        {error ? <p className="mb-2 text-sm text-destructive">{error}</p> : null}
        {!canPublish ? (
          <p className="mb-2 text-sm text-muted-foreground">
            Legg inn SEO-utkast via jobben før publisering er mulig.
          </p>
        ) : null}
        <AdminMobileGodkjennAvvisBar
          disabled={pending}
          godkjennDisabled={pending || props.published || !canPublish}
          godkjennLabel="Godkjenn SEO"
          avvisLabel="Avvis utkast"
          onGodkjenn={() => toggle(true)}
          onAvvis={dismiss}
          extraActions={seoCheckbox}
        />
      </div>
    </div>
  );
}

function OmFmBlogQueueReview(props: {
  draft: Extract<EditorialReviewDetail, { kind: 'blog' }>['draft'];
  aboutBlogPendingApi: string;
  onDone: () => void;
  onSaved: () => void;
  onQueueRefresh: () => void;
}) {
  const { draft } = props;
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [shareOnBluesky, setShareOnBluesky] = useState(() => !draft.isMilestone);

  const runAction = (action: 'publish' | 'discard') => {
    const confirmMessage =
      action === 'publish'
        ? `Publisere «${draft.title}» på bloggen?`
        : `Forkaste utkastet «${draft.title}»? Det blir markert som avvist i CMS.`;
    if (!window.confirm(confirmMessage)) return;

    startTransition(async () => {
      setError('');
      const result = await runAdminJsonAction<{ message?: string; error?: string }>(
        props.aboutBlogPendingApi,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: draft.id,
            action,
            share_on_bluesky:
              action === 'publish' ? (shareOnBluesky ?? !draft.isMilestone) : undefined,
          }),
        },
        'Handlingen feilet.',
      );
      finishAdminJsonAction(result, {
        setError,
        onQueueRefresh: props.onQueueRefresh,
        onSuccess: () => {
          props.onDone();
          props.onSaved();
        },
      });
    });
  };

  const payloadHref = draft.payloadAdminUrl;

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-2 lg:items-start">
      <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4">
        <header className="space-y-1">
          <h1 className="text-xl font-bold text-foreground">{draft.title}</h1>
          <p className="text-sm text-muted-foreground">Om Folkets Meninger · manuell publisering i Payload</p>
        </header>
        {draft.excerpt ? <p className="text-sm text-muted-foreground">{draft.excerpt}</p> : null}
        <div className="rounded-xl border border-border bg-muted/20 p-4">
          <BlogArticleBody markdown={draft.bodyMarkdown} />
        </div>
        <div className="hidden space-y-3 border-t border-border pt-4 md:block">
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-foreground">
            <Checkbox
              checked={shareOnBluesky}
              disabled={pending}
              onCheckedChange={(checked) => setShareOnBluesky(checked === true)}
            />
            <span>Del på Bluesky</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => runAction('publish')}
              className={cn(buttonVariants({ variant: 'default' }), 'min-h-11')}
            >
              Publiser
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => runAction('discard')}
              className={cn(buttonVariants({ variant: 'outline' }), 'min-h-11')}
            >
              Forkast
            </button>
            {payloadHref ? (
              <a
                href={payloadHref}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants({ variant: 'outline' }), 'min-h-11 gap-1.5')}
              >
                Payload
              </a>
            ) : null}
          </div>
        </div>
        <div className="md:hidden">
          {error ? <p className="mb-2 text-sm text-destructive">{error}</p> : null}
          <AdminMobileGodkjennAvvisBar
            disabled={pending}
            godkjennLabel="Publiser"
            avvisLabel="Forkast"
            onGodkjenn={() => runAction('publish')}
            onAvvis={() => runAction('discard')}
            extraActions={
              <>
                <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm text-foreground">
                  <Checkbox
                    checked={shareOnBluesky}
                    disabled={pending}
                    onCheckedChange={(checked) => setShareOnBluesky(checked === true)}
                  />
                  <span>Del på Bluesky</span>
                </label>
                {payloadHref ? (
                  <a
                    href={payloadHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      buttonVariants({ variant: 'outline' }),
                      'min-h-11 w-full justify-center gap-1.5',
                    )}
                  >
                    Payload
                  </a>
                ) : null}
              </>
            }
          />
        </div>
      </section>
      <aside className="min-w-0 rounded-2xl border border-border bg-card p-4">
        <RedaksjonspultFaktakvitteringPanel
          parsed={draft.factReceipt ? { kind: 'plain', text: draft.factReceipt, extractedUrls: [] } : { kind: 'empty' }}
          sourceLinks={draft.sources}
        />
      </aside>
    </div>
  );
}

function FormbricksPollSuggestionReview(props: {
  detail: Extract<EditorialReviewDetail, { kind: 'formbricksPollSuggestion' }>;
  onRefresh: () => void;
  onQueueRefresh: () => void;
}) {
  const { detail } = props;
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const runAction = (action: 'approve' | 'dismiss') => {
    startTransition(async () => {
      setError('');
      setMessage('');
      const result = await runAdminJsonAction<{ error?: string; pollId?: string }>(
        '/api/admin/formbricks/poll-suggestions',
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: detail.suggestionId, action }),
        },
      );
      finishAdminJsonAction(result, {
        setError,
        onQueueRefresh: props.onQueueRefresh,
        onSuccess: () => {
          const pollId = result.ok ? result.data.pollId : undefined;
          if (action === 'approve') {
            setMessage(
              pollId
                ? `Utkast opprettet (${pollId}). Publiseres ikke automatisk.`
                : 'Utkast opprettet. Publiseres ikke automatisk.',
            );
          } else {
            setMessage('Forslaget er avvist.');
          }
          props.onRefresh();
        },
      });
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
  onQueueRefresh: () => void;
}) {
  const { detail } = props;
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  const runPollAction = (action: 'publish' | 'archive') => {
    startTransition(async () => {
      setError('');
      const result = await runAdminJsonAction<{ error?: string }>(
        '/api/admin/polls',
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: detail.pollId, action }),
        },
      );
      finishAdminJsonAction(result, {
        setError,
        onQueueRefresh: props.onQueueRefresh,
        onSuccess: props.onRefresh,
      });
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
  const buttons = (
    <>
      {props.error ? <p className="w-full text-sm text-destructive">{props.error}</p> : null}
      <button
        type="button"
        disabled={props.pending}
        onClick={props.onPublish}
        className={cn(
          'inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-brand-foreground hover:opacity-90 disabled:opacity-50',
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
          'inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted/40 disabled:opacity-50',
          VURDER_FOCUS_RING,
        )}
      >
        Arkiver utkast
      </button>
    </>
  );

  return (
    <>
      <div className="hidden flex-col gap-2 border-t border-border pt-4 sm:flex sm:flex-row sm:flex-wrap">
        {buttons}
      </div>
      <MobilePrimaryActions>{buttons}</MobilePrimaryActions>
    </>
  );
}

function MobilePrimaryActions({ children }: { children: ReactNode }) {
  return (
    <AdminMobileDraftActions>
      <div className="grid grid-cols-2 gap-2">{children}</div>
    </AdminMobileDraftActions>
  );
}

function SummaryQueueReview(props: {
  item: AiSummaryReviewItem;
  contentFeedbackApiPath: string;
  onQueueRefresh: () => void;
  onSaved: () => void;
}) {
  const { item } = props;
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2 lg:items-start">
      <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-lg font-semibold text-foreground">{item.title}</h2>
        <p className="whitespace-pre-wrap text-sm text-muted-foreground">{item.narrative}</p>
        <ContentFeedbackPanel
          contentType="ai_summary"
          contentId={item.issueId}
          contentSubjectTitle={item.title}
          contentFeedbackApiPath={props.contentFeedbackApiPath}
          onQueueRefresh={props.onQueueRefresh}
          title="Vurder sammendraget"
          description="Godkjenning lagres internt. Avvisning setter saken i kø for ny generering — ingenting publiseres automatisk."
          onSkip={props.onSaved}
          onSaved={props.onSaved}
        />
      </section>
      <aside className="rounded-2xl border border-border bg-card p-4">
        <RedaksjonspultFaktakvitteringPanel
          parsed={{ kind: 'empty' }}
          sourceLinks={item.sources.map((source) => ({
            label: source.title,
            url: source.url ?? '',
          })).filter((link) => link.url.length > 0)}
        />
        <p className="mt-3 text-xs text-muted-foreground">
          Kilder fra sammendraget (kun admin). Full faktakvittering vises ikke på nettsiden.
        </p>
      </aside>
    </div>
  );
}

function TranslationQueueReview(props: {
  item: IssueTranslationAdminRow;
  issueTranslationsApi: string;
  onSaved: () => void;
  onQueueRefresh: () => void;
}) {
  const { item } = props;
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  const publish = () => {
    startTransition(async () => {
      setError('');
      const result = await runAdminJsonAction<{ error?: string }>(
        props.issueTranslationsApi,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            issueId: item.issueId,
            lang: item.lang,
            published: true,
          }),
        },
        'Kunne ikke godkjenne.',
      );
      finishAdminJsonAction(result, {
        setError,
        onQueueRefresh: props.onQueueRefresh,
        onSuccess: props.onSaved,
      });
    });
  };

  const dismiss = () => {
    startTransition(async () => {
      setError('');
      const result = await runAdminJsonAction<{ error?: string }>(
        props.issueTranslationsApi,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'dismiss',
            issueId: item.issueId,
            lang: item.lang,
          }),
        },
        'Kunne ikke avvise.',
      );
      finishAdminJsonAction(result, {
        setError,
        onQueueRefresh: props.onQueueRefresh,
        onSuccess: props.onSaved,
      });
    });
  };

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2 lg:items-start">
      <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-lg font-semibold text-foreground">{item.issueTitle ?? item.issueId}</h2>
        <p className="text-sm text-muted-foreground">
          {item.lang === 'nn' ? 'Nynorsk' : 'Engelsk'}
          {item.published ? ' · allerede godkjent' : ''}
        </p>
        {item.title ? <p className="text-sm font-medium text-foreground">{item.title}</p> : null}
        {item.summary ? (
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">{item.summary}</p>
        ) : null}
        <div className="hidden space-y-2 border-t border-border pt-4 md:block">
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending || item.published}
              onClick={publish}
              className={cn(
                'inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-brand-foreground hover:opacity-90 disabled:opacity-50',
                VURDER_FOCUS_RING,
              )}
            >
              Godkjenn oversettelse
            </button>
            <button
              type="button"
              disabled={pending || item.published}
              onClick={dismiss}
              className={cn(
                'inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted/40 disabled:opacity-50',
                VURDER_FOCUS_RING,
              )}
            >
              Avvis oversettelse
            </button>
          </div>
        </div>
        <div className="md:hidden">
          {error ? <p className="mb-2 text-sm text-destructive">{error}</p> : null}
          <AdminMobileGodkjennAvvisBar
            disabled={pending || item.published}
            godkjennLabel="Godkjenn oversettelse"
            avvisLabel="Avvis oversettelse"
            onGodkjenn={publish}
            onAvvis={dismiss}
          />
        </div>
      </section>
      <aside className="rounded-2xl border border-border bg-card p-4">
        <RedaksjonspultFaktakvitteringPanel parsed={{ kind: 'empty' }} />
      </aside>
    </div>
  );
}

function WakeupQueueReview({ row }: { row: WakeupReportDraftRow }) {
  const pdfHref = `/api/admin/wakeup-reports/${encodeURIComponent(row.id)}/pdf`;
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2 lg:items-start">
      <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-lg font-semibold text-foreground">{row.tema}</h2>
        {row.standpunkt ? (
          <p className="text-sm text-muted-foreground">{row.standpunkt}</p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          Rapportutkast sendes manuelt til Stortinget — ingen auto-publisering.
        </p>
        <a
          href={pdfHref}
          className={cn(
            'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted/40',
            VURDER_FOCUS_RING,
          )}
          data-testid="wakeup-download-pdf"
        >
          <Download className="h-4 w-4" aria-hidden />
          Last ned PDF (Gotenberg)
        </a>
        <Link href={row.topicHref} className="block text-sm font-medium text-brand hover:underline">
          Åpne research-tema
        </Link>
      </section>
      <aside className="rounded-2xl border border-border bg-card p-4">
        <RedaksjonspultFaktakvitteringPanel parsed={{ kind: 'empty' }} />
      </aside>
    </div>
  );
}

function InnspillQueueReview(props: {
  row: SiteFeedbackAdminRow;
  onSaved: () => void;
  onQueueRefresh: () => void;
}) {
  const { row } = props;
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  const patch = (status: 'lest' | 'besvart') => {
    startTransition(async () => {
      setError('');
      const result = await runAdminJsonAction<{ error?: string }>(
        '/api/admin/innspill',
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: row.id, status }),
        },
        'Kunne ikke oppdatere.',
      );
      finishAdminJsonAction(result, {
        setError,
        onQueueRefresh: props.onQueueRefresh,
        onSuccess: props.onSaved,
      });
    });
  };

  const actions = (
    <>
      {error ? <p className="w-full text-sm text-destructive">{error}</p> : null}
      <button
        type="button"
        disabled={pending}
        onClick={() => patch('lest')}
        className={cn(
          'inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-brand-foreground hover:opacity-90 disabled:opacity-50',
          VURDER_FOCUS_RING,
        )}
      >
        Godkjenn forslag
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => patch('besvart')}
        className={cn(
          'inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted/40 disabled:opacity-50',
          VURDER_FOCUS_RING,
        )}
      >
        Avvis / ferdig
      </button>
    </>
  );

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2 lg:items-start">
      <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <p className="text-sm text-foreground">{row.message}</p>
        <p className="text-sm text-muted-foreground">
          Forslag:{' '}
          {formatSuggestedCategory(row.suggested_category) ??
            (row.suggested_spam ? 'Mulig spam' : 'Klassifisering')}
        </p>
        <div className="hidden border-t border-border pt-4 sm:block">
          <div className="flex flex-wrap gap-2">{actions}</div>
        </div>
        <MobilePrimaryActions>{actions}</MobilePrimaryActions>
      </section>
      <aside className="rounded-2xl border border-border bg-card p-4">
        <RedaksjonspultFaktakvitteringPanel parsed={{ kind: 'empty' }} />
      </aside>
    </div>
  );
}