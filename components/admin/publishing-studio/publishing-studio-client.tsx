'use client';

import { useCallback, useId, useMemo, useState } from 'react';
import { BlogDraftReview } from '@/components/admin/blog-draft-review';
import { AboutBlogAdminPanels } from '@/components/admin/about-blog-admin-panels';
import { OrdVsHandlingClient } from '@/components/admin/ord-vs-handling/ord-vs-handling-client';
import { WeeklyNewsletterBuilder } from '@/components/admin/publishing-studio/weekly-newsletter-builder';
import { ExternalLink, Loader2, Plus, Sparkles, XCircle } from 'lucide-react';
import { RedaksjonspultFaktakvitteringPanel } from '@/components/admin/redaksjonspult-faktakvittering-panel';
import { usePublishingStudioTab } from '@/components/admin/publishing-studio/use-publishing-studio-tab';
import { PublishingIntegrationStatusBanner } from '@/components/admin/publishing-studio/integration-status-banner';
import { NewsletterEmailPreview } from '@/components/admin/publishing-studio/newsletter-email-preview';
import { WeeklyHtmlSandboxPreview } from '@/components/admin/publishing-studio/weekly-html-sandbox-preview';
import { SomeChannelPreviewCard } from '@/components/admin/publishing-studio/some-channel-preview';
import { WorkflowStatusBadge } from '@/components/admin/publishing-studio/workflow-status-badge';
import { PublishingCaseSuggestionsPanel } from '@/components/admin/publishing-studio/publishing-case-suggestions-panel';
import { ShortLinkCopyButton } from '@/components/admin/publishing-studio/short-link-copy-button';
import { publishingDraftApprovedForExternalSync } from '@/lib/admin/publishing-studio/draft-state';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import Link from 'next/link';
import {
  PUBLISHING_STUDIO_UI_SOME_CHANNELS,
  PUBLISHING_SOME_CHANNELS,
  SOME_CHANNEL_LABELS,
  isPublishingStudioUiSomeChannel,
  checkSomeHashtags,
  checkSomeLinkUrl,
  composeSomePostText,
  someLengthStatus,
  type PublishingSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import type { PublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';
import {
  checklistHasBlockingFails,
  runNewsletterPreflightChecklist,
  type NewsletterDraftItem,
} from '@/lib/admin/publishing-studio/newsletter-checklist';
import type { NewsletterDraftRow, SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import {
  PUBLISHING_STUDIO_TAB_LABELS,
  publiseringsstudioWeeklyDraftHref,
  type PublishingStudioTab,
} from '@/lib/admin/publishing-studio/navigation';
import { newsletterDraftIsWeeklySaved } from '@/lib/admin/publishing-studio/weekly-newsletter/from-newsletter-row';
import type { WeeklyNewsletterReopenableDraft } from '@/components/admin/publishing-studio/weekly-newsletter-builder';
import type { OrdVsHandlingDraftRow } from '@/lib/admin/ord-vs-handling/types';
import { ABOUT_BLOG_CATEGORY_SLUG } from '@/lib/blog/about-blog-constants';
import { PUBLIC_APP_URL, routes } from '@/lib/routes';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import {
  osloLocalDateTimeToUtcDate,
  utcIsoToOsloLocalInput,
} from '@/lib/format/oslo-datetime';
import { parseEditorialFactReceipt } from '@/lib/admin/redaksjonspult/fact-receipt-display';
import { cn } from '@/lib/utils';

type Props = {
  initialTab: PublishingStudioTab;
  capabilities: PublishingStudioCapabilities;
  initialSomeDrafts: SomeDraftRow[];
  initialNewsletterDrafts: NewsletterDraftRow[];
  someTableMissing: boolean;
  newsletterTableMissing: boolean;
  seedRelated?: {
    kind: 'blog' | 'sak';
    id: string;
    title: string;
  } | null;
  somePostsTodayOslo?: number;
  postizCalendarConfigured?: boolean;
  ordVsHandlingDrafts: OrdVsHandlingDraftRow[];
  ordVsHandlingTableMissing: boolean;
  cmsConfigured: boolean;
  storageConfigured: boolean;
  initialWeeklyDraftId?: string | null;
  initialNewsletterDraftId?: string | null;
};

function pickInitialNewsletterDraftId(
  drafts: NewsletterDraftRow[],
  preferredId: string | null | undefined,
): string | null {
  const trimmed = preferredId?.trim();
  if (trimmed && drafts.some((draft) => draft.id === trimmed)) {
    return trimmed;
  }
  return drafts[0]?.id ?? null;
}

function newItemId(): string {
  return `item-${Math.random().toString(36).slice(2, 9)}`;
}

export function PublishingStudioClient({
  initialTab,
  capabilities,
  initialSomeDrafts,
  initialNewsletterDrafts,
  someTableMissing,
  newsletterTableMissing,
  seedRelated,
  somePostsTodayOslo = 0,
  postizCalendarConfigured = false,
  ordVsHandlingDrafts,
  ordVsHandlingTableMissing,
  cmsConfigured,
  storageConfigured,
  initialWeeklyDraftId = null,
  initialNewsletterDraftId = null,
}: Props) {
  const tablistId = useId();
  const [tab, setTab] = usePublishingStudioTab(initialTab);
  const [someDrafts, setSomeDrafts] = useState(initialSomeDrafts);
  const [newsletterDrafts, setNewsletterDrafts] = useState(initialNewsletterDrafts);
  const [selectedSomeId, setSelectedSomeId] = useState<string | null>(
    initialSomeDrafts[0]?.id ?? null,
  );
  const [selectedNewsletterId, setSelectedNewsletterId] = useState<string | null>(() =>
    pickInitialNewsletterDraftId(initialNewsletterDrafts, initialNewsletterDraftId),
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageTone, setMessageTone] = useState<'success' | 'error' | 'info'>('info');

  const setStudioMessage = useCallback((text: string | null, tone: 'success' | 'error' | 'info') => {
    setMessage(text);
    setMessageTone(tone);
  }, []);
  const [newsletterViewport, setNewsletterViewport] = useState<'desktop' | 'mobile'>('desktop');

  const weeklyReopenableDrafts = useMemo((): WeeklyNewsletterReopenableDraft[] => {
    return newsletterDrafts
      .filter(newsletterDraftIsWeeklySaved)
      .map((row) => ({
        id: row.id,
        subject: row.subject,
        workflowStatus: row.workflowStatus,
        updatedAt: row.updatedAt,
      }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [newsletterDrafts]);

  const selectedSome = useMemo(
    () => someDrafts.find((draft) => draft.id === selectedSomeId) ?? null,
    [someDrafts, selectedSomeId],
  );
  const selectedNewsletter = useMemo(
    () => newsletterDrafts.find((draft) => draft.id === selectedNewsletterId) ?? null,
    [newsletterDrafts, selectedNewsletterId],
  );

  const newsletterExternallyApproved =
    selectedNewsletter != null &&
    publishingDraftApprovedForExternalSync(selectedNewsletter.workflowStatus);

  const [someForm, setSomeForm] = useState(() => ({
    channel: (selectedSome?.channel ?? 'x') as PublishingSomeChannel,
    bodyText: selectedSome?.bodyText ?? '',
    threadParts:
      (selectedSome?.threadParts?.length ?? 0) > 0
        ? [...(selectedSome?.threadParts ?? [])].sort((a, b) => a.partIndex - b.partIndex)
        : [{ partIndex: 0, bodyText: selectedSome?.bodyText ?? '' }],
    linkUrl: selectedSome?.linkUrl ?? '',
    hashtagsText: (selectedSome?.hashtags ?? []).join(' '),
    scheduledAtLocal: toLocalInputValue(selectedSome?.scheduledAt),
    relatedTitle: selectedSome?.relatedTitle ?? seedRelated?.title ?? '',
    relatedKind: selectedSome?.relatedKind ?? seedRelated?.kind ?? null,
    relatedId: selectedSome?.relatedId ?? seedRelated?.id ?? '',
  }));

  const [newsletterForm, setNewsletterForm] = useState(() => ({
    subject: selectedNewsletter?.subject ?? '',
    preheader: selectedNewsletter?.preheader ?? '',
    introText: selectedNewsletter?.introText ?? '',
    items: selectedNewsletter?.items ?? defaultNewsletterItems(seedRelated),
    scheduledAtLocal: toLocalInputValue(selectedNewsletter?.scheduledAt),
  }));

  const syncSomeForm = useCallback((draft: SomeDraftRow | null) => {
    if (!draft) return;
    setSomeForm({
      channel: draft.channel,
      bodyText: draft.bodyText,
      threadParts:
        draft.threadParts.length > 0
          ? [...draft.threadParts].sort((a, b) => a.partIndex - b.partIndex)
          : [{ partIndex: 0, bodyText: draft.bodyText }],
      linkUrl: draft.linkUrl ?? '',
      hashtagsText: draft.hashtags.join(' '),
      scheduledAtLocal: toLocalInputValue(draft.scheduledAt),
      relatedTitle: draft.relatedTitle ?? '',
      relatedKind: draft.relatedKind,
      relatedId: draft.relatedId ?? '',
    });
  }, []);

  const syncNewsletterForm = useCallback((draft: NewsletterDraftRow | null) => {
    if (!draft) return;
    setNewsletterForm({
      subject: draft.subject,
      preheader: draft.preheader,
      introText: draft.introText,
      items: draft.items,
      scheduledAtLocal: toLocalInputValue(draft.scheduledAt),
    });
  }, []);

  const composedSome = useMemo(() => {
    const parts = someForm.threadParts;
    const last = parts[parts.length - 1];
    const body = last?.bodyText ?? someForm.bodyText;
    return composeSomePostText({
      body,
      linkUrl: someForm.linkUrl,
      hashtags: someForm.hashtagsText.split(/\s+/).filter(Boolean),
    });
  }, [someForm.bodyText, someForm.hashtagsText, someForm.linkUrl, someForm.threadParts]);

  const someChannelOptions = useMemo((): PublishingSomeChannel[] => {
    const options: PublishingSomeChannel[] = [...PUBLISHING_STUDIO_UI_SOME_CHANNELS];
    if (someForm.channel && !isPublishingStudioUiSomeChannel(someForm.channel)) {
      if ((PUBLISHING_SOME_CHANNELS as readonly string[]).includes(someForm.channel)) {
        options.push(someForm.channel);
      }
    }
    return options;
  }, [someForm.channel]);

  const someExternallyApproved =
    selectedSome != null && publishingDraftApprovedForExternalSync(selectedSome.workflowStatus);

  const lengthInfo = someLengthStatus(someForm.channel, composedSome);
  const linkCheck = checkSomeLinkUrl(someForm.linkUrl);
  const hashtagCheck = checkSomeHashtags(someForm.hashtagsText.split(/\s+/).filter(Boolean));

  const selectedSomeFactReceipt = useMemo(() => {
    const receipt = selectedSome?.internalFactReceipt;
    if (!receipt || Object.keys(receipt).length === 0) {
      return parseEditorialFactReceipt(null);
    }
    return parseEditorialFactReceipt(JSON.stringify(receipt));
  }, [selectedSome]);

  const runSomeMotor = async () => {
    setBusy(true);
    setStudioMessage(null, 'info');
    try {
      const res = await fetch('/api/admin/publishing-studio/some-motor/generate', {
        method: 'POST',
      });
      const json = (await res.json()) as {
        error?: string;
        createdCount?: number;
        skippedCount?: number;
      };
      if (!res.ok) {
        setStudioMessage(json.error ?? 'Kunne ikke kjøre SoMe-motoren.', 'error');
        return;
      }
      const listRes = await fetch('/api/admin/publishing-studio/some-drafts', { cache: 'no-store' });
      const listJson = (await listRes.json()) as { drafts?: SomeDraftRow[] };
      if (listRes.ok && listJson.drafts) {
        setSomeDrafts(listJson.drafts);
        if (listJson.drafts[0]) {
          setSelectedSomeId(listJson.drafts[0].id);
          syncSomeForm(listJson.drafts[0]);
        }
      }
      setStudioMessage(
        `SoMe-motor ferdig: ${json.createdCount ?? 0} nye utkast, ${json.skippedCount ?? 0} hoppet over (ingen auto-publisering).`,
        'success',
      );
    } finally {
      setBusy(false);
    }
  };

  const rejectSomeDraft = async () => {
    if (!selectedSome) return;
    setBusy(true);
    setStudioMessage(null, 'info');
    try {
      const res = await fetch(
        `/api/admin/publishing-studio/some-drafts/${encodeURIComponent(selectedSome.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workflow_status: 'avvist' }),
        },
      );
      const json = (await res.json()) as { draft?: SomeDraftRow; error?: string };
      if (!res.ok) {
        setStudioMessage(json.error ?? 'Kunne ikke avvise utkastet.', 'error');
        return;
      }
      setSomeDrafts((prev) => prev.filter((d) => d.id !== selectedSome.id));
      setSelectedSomeId(null);
      setStudioMessage('Utkastet er avvist og skjules fra listen.', 'success');
    } finally {
      setBusy(false);
    }
  };

  const newsletterChecklist = useMemo(
    () =>
      runNewsletterPreflightChecklist({
        subject: newsletterForm.subject,
        preheader: newsletterForm.preheader,
        introText: newsletterForm.introText,
        items: newsletterForm.items,
      }),
    [newsletterForm],
  );

  const createSomeDraft = async () => {
    setBusy(true);
    setStudioMessage(null, 'info');
    try {
      if (!linkCheck.ok) {
        setStudioMessage(linkCheck.message, 'error');
        return;
      }
      const res = await fetch('/api/admin/publishing-studio/some-drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: someForm.channel,
          body_text: someForm.bodyText,
          link_url: normalizeSomeLinkUrl(someForm.linkUrl),
          hashtags: someForm.hashtagsText.split(/\s+/).filter(Boolean),
          related_kind: someForm.relatedKind,
          related_id: someForm.relatedId || null,
          related_title: someForm.relatedTitle || null,
          scheduled_at: fromLocalInputValue(someForm.scheduledAtLocal),
        }),
      });
      const json = await readPublishingStudioJson<{ draft?: SomeDraftRow; error?: string }>(res);
      if (!json.ok || !json.data?.draft) {
        setStudioMessage(json.error ?? 'Kunne ikke opprette SoMe-utkast.', 'error');
        return;
      }
      setSomeDrafts((prev) => [json.data!.draft!, ...prev]);
      setSelectedSomeId(json.data.draft.id);
      syncSomeForm(json.data.draft);
      setStudioMessage('SoMe-utkast opprettet.', 'success');
    } catch {
      setStudioMessage('Kunne ikke opprette SoMe-utkast — nettverksfeil. Prøv igjen.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const sendSomeDraftToPostiz = async () => {
    if (!selectedSome) {
      setStudioMessage('Velg et utkast før du sender til Postiz.', 'error');
      return;
    }
    setBusy(true);
    setStudioMessage(null, 'info');
    try {
      const res = await fetch(
        `/api/admin/publishing-studio/some-drafts/${encodeURIComponent(selectedSome.id)}/postiz`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'draft' }),
        },
      );
      const json = await readPublishingStudioJson<{
        draft?: SomeDraftRow;
        error?: string;
        message?: string;
      }>(res);
      if (!json.ok || !json.data?.draft) {
        setStudioMessage(json.error ?? 'Kunne ikke sende utkast til Postiz.', 'error');
        return;
      }
      setSomeDrafts((prev) =>
        prev.map((d) => (d.id === json.data!.draft!.id ? json.data!.draft! : d)),
      );
      syncSomeForm(json.data.draft);
      setStudioMessage(json.data.message ?? 'Utkast sendt til Postiz.', 'success');
    } catch {
      setStudioMessage('Kunne ikke sende utkast til Postiz — nettverksfeil. Prøv igjen.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitSomeForApproval = async () => {
    if (!selectedSome) {
      setStudioMessage('Velg et utkast før du sender til utkastkøen.', 'error');
      return;
    }
    setBusy(true);
    setStudioMessage(null, 'info');
    try {
      const res = await fetch(
        `/api/admin/publishing-studio/some-drafts/${encodeURIComponent(selectedSome.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workflow_status: 'til_godkjenning' }),
        },
      );
      const json = await readPublishingStudioJson<{ draft?: SomeDraftRow; error?: string }>(res);
      if (!json.ok || !json.data?.draft) {
        setStudioMessage(json.error ?? 'Kunne ikke sende til utkastkøen.', 'error');
        return;
      }
      setSomeDrafts((prev) =>
        prev.map((d) => (d.id === json.data!.draft!.id ? json.data!.draft! : d)),
      );
      syncSomeForm(json.data.draft);
      setStudioMessage('Sendt til utkastkøen for godkjenning.', 'success');
    } finally {
      setBusy(false);
    }
  };

  const submitNewsletterForApproval = async () => {
    if (!selectedNewsletter) {
      setStudioMessage('Velg et nyhetsbrev-utkast først.', 'error');
      return;
    }
    setBusy(true);
    setStudioMessage(null, 'info');
    try {
      const res = await fetch(
        `/api/admin/publishing-studio/newsletter-drafts/${encodeURIComponent(selectedNewsletter.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workflow_status: 'til_godkjenning' }),
        },
      );
      const json = await readPublishingStudioJson<{ draft?: NewsletterDraftRow; error?: string }>(res);
      if (!json.ok || !json.data?.draft) {
        setStudioMessage(json.error ?? 'Kunne ikke sende til utkastkøen.', 'error');
        return;
      }
      setNewsletterDrafts((prev) =>
        prev.map((d) => (d.id === json.data!.draft!.id ? json.data!.draft! : d)),
      );
      syncNewsletterForm(json.data.draft);
      setStudioMessage('Nyhetsbrev sendt til utkastkøen.', 'success');
    } finally {
      setBusy(false);
    }
  };

  const saveSomeDraft = async () => {
    if (!selectedSome) {
      setStudioMessage('Velg et utkast før du lagrer.', 'error');
      return;
    }
    if (!linkCheck.ok) {
      setStudioMessage(linkCheck.message, 'error');
      return;
    }
    const scheduledAt = fromLocalInputValue(someForm.scheduledAtLocal);
    if (someForm.scheduledAtLocal.trim() && !scheduledAt) {
      setStudioMessage(
        'Planlagt tid er ugyldig. Velg dato og klokkeslett på nytt (Europe/Oslo).',
        'error',
      );
      return;
    }
    setBusy(true);
    setStudioMessage(null, 'info');
    try {
      const res = await fetch(
        `/api/admin/publishing-studio/some-drafts/${encodeURIComponent(selectedSome.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            channel: someForm.channel,
            body_text: someForm.threadParts[0]?.bodyText ?? someForm.bodyText,
            thread_parts: someForm.threadParts.map((p) => ({
              partIndex: p.partIndex,
              bodyText: p.bodyText,
            })),
            link_url: normalizeSomeLinkUrl(someForm.linkUrl),
            hashtags: someForm.hashtagsText.split(/\s+/).filter(Boolean),
            related_kind: someForm.relatedKind,
            related_id: someForm.relatedId || null,
            related_title: someForm.relatedTitle || null,
            scheduled_at: scheduledAt,
          }),
        },
      );
      const json = await readPublishingStudioJson<{ draft?: SomeDraftRow; error?: string }>(res);
      if (!json.ok || !json.data?.draft) {
        setStudioMessage(json.error ?? 'Kunne ikke lagre SoMe-utkast.', 'error');
        return;
      }
      setSomeDrafts((prev) =>
        prev.map((d) => (d.id === json.data!.draft!.id ? json.data!.draft! : d)),
      );
      syncSomeForm(json.data.draft);
      setStudioMessage('SoMe-utkast lagret.', 'success');
    } catch {
      setStudioMessage('Kunne ikke lagre SoMe-utkast — nettverksfeil. Prøv igjen.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const createNewsletterDraft = async () => {
    setBusy(true);
    setStudioMessage(null, 'info');
    try {
      const res = await fetch('/api/admin/publishing-studio/newsletter-drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: newsletterForm.subject,
          preheader: newsletterForm.preheader,
          intro_text: newsletterForm.introText,
          items: newsletterForm.items,
          scheduled_at: fromLocalInputValue(newsletterForm.scheduledAtLocal),
        }),
      });
      const json = await readPublishingStudioJson<{ draft?: NewsletterDraftRow; error?: string }>(res);
      if (!json.ok || !json.data?.draft) {
        setStudioMessage(json.error ?? 'Kunne ikke opprette nyhetsbrev-utkast.', 'error');
        return;
      }
      setNewsletterDrafts((prev) => [json.data!.draft!, ...prev]);
      setSelectedNewsletterId(json.data.draft.id);
      syncNewsletterForm(json.data.draft);
      setStudioMessage('Nyhetsbrev-utkast opprettet.', 'success');
    } catch {
      setStudioMessage('Kunne ikke opprette nyhetsbrev-utkast — nettverksfeil.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveNewsletterDraft = async () => {
    if (!selectedNewsletter) {
      setStudioMessage('Velg et nyhetsbrev-utkast før du lagrer.', 'error');
      return;
    }
    if (checklistHasBlockingFails(newsletterChecklist)) {
      setStudioMessage('Rett opp i sjekklisten før du lagrer utkastet.', 'error');
      return;
    }
    setBusy(true);
    setStudioMessage(null, 'info');
    try {
      const res = await fetch(
        `/api/admin/publishing-studio/newsletter-drafts/${encodeURIComponent(selectedNewsletter.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subject: newsletterForm.subject,
            preheader: newsletterForm.preheader,
            intro_text: newsletterForm.introText,
            items: newsletterForm.items,
            scheduled_at: fromLocalInputValue(newsletterForm.scheduledAtLocal),
          }),
        },
      );
      const json = await readPublishingStudioJson<{ draft?: NewsletterDraftRow; error?: string }>(res);
      if (!json.ok || !json.data?.draft) {
        setStudioMessage(json.error ?? 'Kunne ikke lagre nyhetsbrev-utkast.', 'error');
        return;
      }
      setNewsletterDrafts((prev) =>
        prev.map((d) => (d.id === json.data!.draft!.id ? json.data!.draft! : d)),
      );
      syncNewsletterForm(json.data.draft);
      setStudioMessage('Nyhetsbrev-utkast lagret.', 'success');
    } catch {
      setStudioMessage('Kunne ikke lagre nyhetsbrev-utkast — nettverksfeil.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6" lang="nb-NO">
      <PublishingIntegrationStatusBanner capabilities={capabilities} />

      <div
        className="-mx-1 flex gap-1 overflow-x-auto rounded-xl bg-muted/50 p-1 sm:mx-0"
        role="tablist"
        aria-label="Publiseringsstudio"
      >
        {(
          Object.entries(PUBLISHING_STUDIO_TAB_LABELS) as Array<[PublishingStudioTab, string]>
        ).map(([id, label]) => {
          const selected = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setTab(id)}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg px-3 py-2.5 text-sm font-medium',
                VURDER_FOCUS_RING,
                selected
                  ? 'bg-card text-brand shadow-sm'
                  : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
              )}
            >
              {label}
            </button>
          );
        })}
      </div>

      {message ? (
        <StudioActionStatus message={message} tone={messageTone} className="hidden md:block" />
      ) : null}

      {tab === 'blogg' ? (
        <section className="space-y-4" aria-labelledby={`${tablistId}-blogg`}>
          <h3 id={`${tablistId}-blogg`} className="text-base font-semibold text-foreground">
            Bloggutkast til vurdering
          </h3>
          <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
            <p className="text-sm font-medium text-foreground">Kortlenke til blogginnlegg</p>
            <p className="text-xs text-muted-foreground">
              Lim inn publisert eller planlagt artikkel-URL — Shlink bruker samme domene som før.
            </p>
            <BlogShortLinkField />
          </div>
          <BlogDraftReview />
        </section>
      ) : tab === 'ord-vs-handling' ? (
        <OrdVsHandlingClient
          initialDrafts={ordVsHandlingDrafts}
          tableMissing={ordVsHandlingTableMissing}
          cmsConfigured={cmsConfigured}
          storageConfigured={storageConfigured}
        />
      ) : tab === 'om-folkets-meninger' ? (
        <AboutBlogAdminPanels publicCategoryHref={`${routes.blogg}/tema/${ABOUT_BLOG_CATEGORY_SLUG}`} />
      ) : tab === 'ukens-nyhetsbrev' ? (
        <WeeklyNewsletterBuilder
          capabilities={capabilities}
          initialOpenDraftId={initialWeeklyDraftId}
          reopenableDrafts={weeklyReopenableDrafts}
        />
      ) : tab === 'some' ? (
        <section className="grid gap-6 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]" aria-labelledby={`${tablistId}-some`}>
          <div className="space-y-3">
            <h3 id={`${tablistId}-some`} className="text-base font-semibold text-foreground">
              Dine SoMe-utkast
            </h3>
            {someTableMissing ? (
              <p className="text-sm text-muted-foreground">
                Tabellen for SoMe-utkast mangler (venter på database-migrering).
              </p>
            ) : null}
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full justify-start gap-2"
              disabled={busy || someTableMissing}
              onClick={() => void createSomeDraft()}
            >
              <Plus className="size-4" aria-hidden />
              Nytt utkast
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="min-h-11 w-full justify-start gap-2"
              disabled={busy || someTableMissing}
              onClick={() => void runSomeMotor()}
            >
              <Sparkles className="size-4" aria-hidden />
              Generer forslag (X + Bluesky)
            </Button>
            <p className="text-xs text-muted-foreground">
              Motoren lager kun lokale utkast. Postiz får innlegg først når du selv trykker «Send som
              utkast til Postiz».
            </p>
            <ul className="space-y-2">
              {someDrafts.map((draft) => (
                <li key={draft.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSomeId(draft.id);
                      syncSomeForm(draft);
                    }}
                    className={cn(
                      'w-full rounded-lg border px-3 py-3 text-left text-sm',
                      selectedSomeId === draft.id
                        ? 'border-brand/40 bg-brand/5'
                        : 'border-border bg-card hover:bg-muted/40',
                      VURDER_FOCUS_RING,
                    )}
                  >
                    <p className="font-medium text-foreground">
                      {SOME_CHANNEL_LABELS[draft.channel]}
                      {draft.relatedTitle ? ` · ${draft.relatedTitle}` : ''}
                    </p>
                    <p className="mt-1 line-clamp-2 text-muted-foreground">
                      {draft.bodyText || 'Tomt utkast'}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-6">
            {!someTableMissing ? <PublishingCaseSuggestionsPanel /> : null}
            {!selectedSome ? (
              <p className="text-sm text-muted-foreground">
                Velg et utkast eller opprett et nytt for å begynne.
              </p>
            ) : (
              <>
                <WorkflowStatusBadge
                  status={selectedSome.workflowStatus}
                  scheduledAt={selectedSome.scheduledAt}
                />
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label htmlFor="some-channel" className="text-sm font-medium text-foreground">
                        Kanal
                      </label>
                      <select
                        id="some-channel"
                        className="flex min-h-11 w-full rounded-md border border-border bg-background px-3 text-sm"
                        value={someForm.channel}
                        onChange={(event) =>
                          setSomeForm((prev) => ({
                            ...prev,
                            channel: event.target.value as PublishingSomeChannel,
                          }))
                        }
                      >
                        {someChannelOptions.map((channel) => (
                          <option key={channel} value={channel}>
                            {SOME_CHANNEL_LABELS[channel]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-3">
                      <p className="text-sm font-medium text-foreground">Tråd (publiseres som skrevet)</p>
                      {someForm.threadParts.map((part, index) => (
                        <div key={part.partIndex} className="space-y-2">
                          <label
                            htmlFor={`some-thread-${part.partIndex}`}
                            className="text-xs font-medium text-muted-foreground"
                          >
                            Tråddel {index + 1}
                            {index === 0 ? ' (speiles i brødtekst-feltet ved lagring)' : ''}
                          </label>
                          <Textarea
                            id={index === 0 ? 'some-body' : `some-thread-${part.partIndex}`}
                            rows={index === 0 ? 6 : 5}
                            value={part.bodyText}
                            onChange={(event) =>
                              setSomeForm((prev) => {
                                const threadParts = prev.threadParts.map((p, i) =>
                                  i === index ? { ...p, bodyText: event.target.value } : p,
                                );
                                const bodyText =
                                  index === 0
                                    ? event.target.value
                                    : (threadParts[0]?.bodyText ?? prev.bodyText);
                                return { ...prev, threadParts, bodyText };
                              })
                            }
                          />
                        </div>
                      ))}
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="some-link" className="text-sm font-medium text-foreground">
                        Lenke til sak eller artikkel
                      </label>
                      <Input
                        id="some-link"
                        value={someForm.linkUrl}
                        onChange={(event) =>
                          setSomeForm((prev) => ({ ...prev, linkUrl: event.target.value }))
                        }
                        placeholder={`${PUBLIC_APP_URL}/blogg/…`}
                      />
                      <p
                        className={cn(
                          'text-xs',
                          linkCheck.ok ? 'text-muted-foreground' : 'text-destructive',
                        )}
                      >
                        {linkCheck.message}
                      </p>
                      <ShortLinkCopyButton
                        longUrl={someForm.linkUrl}
                        tags={['some', 'publiseringsstudio']}
                        disabled={busy || !linkCheck.ok}
                        onShortUrl={(shortUrl) =>
                          setSomeForm((prev) => ({ ...prev, linkUrl: shortUrl }))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="some-tags" className="text-sm font-medium text-foreground">
                        Emneknagger
                      </label>
                      <Input
                        id="some-tags"
                        value={someForm.hashtagsText}
                        onChange={(event) =>
                          setSomeForm((prev) => ({ ...prev, hashtagsText: event.target.value }))
                        }
                        placeholder="#folketsmeninger #stortinget"
                      />
                      <p
                        className={cn(
                          'text-xs',
                          hashtagCheck.ok ? 'text-muted-foreground' : 'text-destructive',
                        )}
                      >
                        {hashtagCheck.message}
                      </p>
                    </div>
                    {postizCalendarConfigured && somePostsTodayOslo >= 1 ? (
                      <p className="text-sm text-muted-foreground">
                        {somePostsTodayOslo === 1
                          ? 'Det finnes allerede 1 SoMe-innlegg publisert eller planlagt i dag (Europe/Oslo). Standardforslag er i morgen kl. 08:00.'
                          : `Det finnes allerede ${somePostsTodayOslo} SoMe-innlegg publisert eller planlagt i dag (Europe/Oslo). Standardforslag er i morgen kl. 08:00.`}
                      </p>
                    ) : null}
                    <div className="space-y-2">
                      <label htmlFor="some-schedule" className="text-sm font-medium text-foreground">
                        Planlagt tid (Europe/Oslo)
                      </label>
                      <Input
                        id="some-schedule"
                        type="datetime-local"
                        value={someForm.scheduledAtLocal}
                        onChange={(event) =>
                          setSomeForm((prev) => ({
                            ...prev,
                            scheduledAtLocal: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <h4 className="text-sm font-medium text-foreground">Kobling til innhold</h4>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input
                        aria-label="Koblingstype"
                        value={someForm.relatedKind ?? ''}
                        placeholder="blog eller sak"
                        onChange={(event) => {
                          const value = event.target.value.trim();
                          setSomeForm((prev) => ({
                            ...prev,
                            relatedKind: value === 'blog' || value === 'sak' ? value : null,
                          }));
                        }}
                      />
                      <Input
                        aria-label="Koblings-id"
                        value={someForm.relatedId}
                        onChange={(event) =>
                          setSomeForm((prev) => ({ ...prev, relatedId: event.target.value }))
                        }
                      />
                    </div>
                    <Input
                      aria-label="Tittel på koblet innhold"
                      value={someForm.relatedTitle}
                      onChange={(event) =>
                        setSomeForm((prev) => ({ ...prev, relatedTitle: event.target.value }))
                      }
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        className="min-h-11"
                        disabled={busy || someTableMissing}
                        onClick={() => void saveSomeDraft()}
                      >
                        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                        Lagre utkast
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        className="min-h-11"
                        disabled={
                          busy ||
                          someTableMissing ||
                          selectedSome?.workflowStatus === 'til_godkjenning' ||
                          selectedSome?.workflowStatus === 'godkjent'
                        }
                        onClick={() => void submitSomeForApproval()}
                      >
                        Send til utkastkø
                      </Button>
                      {selectedSome?.workflowStatus === 'til_godkjenning' ? (
                        <Link
                          href={`${adminHubRoutes.godkjenning}?type=publisering&item=${encodeURIComponent(`some-utkast:${selectedSome.id}`)}`}
                          className="inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm font-medium text-brand hover:bg-muted"
                        >
                          Åpne i utkastkøen
                        </Link>
                      ) : null}
                      {capabilities.some.postizSyncAvailable ? (
                        <>
                          <Button
                            type="button"
                            className="min-h-11"
                            disabled={busy || someTableMissing || !someExternallyApproved}
                            onClick={() => void sendSomeDraftToPostiz()}
                          >
                            Send som utkast til Postiz
                          </Button>
                        </>
                      ) : (
                        <p className="text-xs text-destructive">
                          Postiz-synk mangler — sett POSTIZ_API_URL eller POSTIZ_ADMIN_URL,
                          POSTIZ_API_KEY og POSTIZ_INTEGRATION_ID_* i miljøet.
                        </p>
                      )}
                      {capabilities.some.postizAdminUrl ? (
                        <a
                          href={capabilities.some.postizAdminUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-4 text-sm font-medium text-foreground hover:bg-muted"
                        >
                          Åpne Postiz
                          <ExternalLink className="size-4" aria-hidden />
                        </a>
                      ) : null}
                    </div>
                    {message ? (
                      <StudioActionStatus
                        message={message}
                        tone={messageTone}
                        className="md:hidden"
                      />
                    ) : null}
                    {!someExternallyApproved ? (
                      <p className="text-xs text-muted-foreground">
                        Postiz-knappene aktiveres etter godkjenning i{' '}
                        <Link href={adminHubRoutes.godkjenning} className="text-brand underline">
                          utkastkøen
                        </Link>
                        .
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Ingenting sendes til Postiz uten at du trykker en av Postiz-knappene over.
                        Standard er utkast — planlegging krever eget valg.
                      </p>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11 gap-2 text-destructive hover:text-destructive"
                      disabled={busy || someTableMissing}
                      onClick={() => void rejectSomeDraft()}
                    >
                      <XCircle className="size-4" aria-hidden />
                      Avvis utkast
                    </Button>
                    <div className="border-t border-border pt-4">
                      <h4 className="text-sm font-semibold text-foreground">Intern faktakvittering</h4>
                      <RedaksjonspultFaktakvitteringPanel
                        parsed={selectedSomeFactReceipt}
                        className="mt-3"
                      />
                    </div>
                  </div>
                  <SomeChannelPreviewCard
                    channel={someForm.channel}
                    composedText={composedSome}
                    lengthStatus={lengthInfo.status}
                    length={lengthInfo.length}
                    limit={lengthInfo.limit}
                  />
                </div>
              </>
            )}
          </div>
        </section>
      ) : (
        <section
          className="grid gap-6 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]"
          aria-labelledby={`${tablistId}-newsletter`}
        >
          <div className="space-y-3">
            <h3 id={`${tablistId}-newsletter`} className="text-base font-semibold text-foreground">
              Nyhetsbrev-utkast
            </h3>
            {newsletterTableMissing ? (
              <p className="text-sm text-muted-foreground">
                Tabellen for nyhetsbrev-utkast mangler (venter på database-migrering).
              </p>
            ) : null}
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full justify-start gap-2"
              disabled={busy || newsletterTableMissing}
              onClick={() => void createNewsletterDraft()}
            >
              <Plus className="size-4" aria-hidden />
              Nytt utkast
            </Button>
            <ul className="space-y-2">
              {newsletterDrafts.map((draft) => (
                <li key={draft.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedNewsletterId(draft.id);
                      syncNewsletterForm(draft);
                    }}
                    className={cn(
                      'w-full rounded-lg border px-3 py-3 text-left text-sm',
                      selectedNewsletterId === draft.id
                        ? 'border-brand/40 bg-brand/5'
                        : 'border-border bg-card hover:bg-muted/40',
                      VURDER_FOCUS_RING,
                    )}
                  >
                    <p className="font-medium text-foreground">
                      {draft.subject.trim() || 'Uten emnelinje'}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {draft.items.length} element(er)
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-6">
            {!selectedNewsletter ? (
              <p className="text-sm text-muted-foreground">
                Velg et utkast eller opprett et nytt nyhetsbrev-utkast.
              </p>
            ) : (
              <>
                <WorkflowStatusBadge
                  status={selectedNewsletter.workflowStatus}
                  scheduledAt={selectedNewsletter.scheduledAt}
                />
                {newsletterDraftIsWeeklySaved(selectedNewsletter) ? (
                  <Link
                    href={publiseringsstudioWeeklyDraftHref(selectedNewsletter.id)}
                    className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline"
                  >
                    Åpne i Ukens nyhetsbrev
                  </Link>
                ) : null}
                <div className="grid gap-6 xl:grid-cols-2">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label htmlFor="nl-subject" className="text-sm font-medium text-foreground">
                        Emnelinje
                      </label>
                      <Input
                        id="nl-subject"
                        value={newsletterForm.subject}
                        onChange={(event) =>
                          setNewsletterForm((prev) => ({
                            ...prev,
                            subject: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="nl-preheader" className="text-sm font-medium text-foreground">
                        Forhåndstekst
                      </label>
                      <Input
                        id="nl-preheader"
                        value={newsletterForm.preheader}
                        onChange={(event) =>
                          setNewsletterForm((prev) => ({
                            ...prev,
                            preheader: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="nl-intro" className="text-sm font-medium text-foreground">
                        Intro
                      </label>
                      <Textarea
                        id="nl-intro"
                        rows={5}
                        value={newsletterForm.introText}
                        onChange={(event) =>
                          setNewsletterForm((prev) => ({
                            ...prev,
                            introText: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-medium text-foreground">Artikler og saker</h4>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="min-h-11"
                          onClick={() =>
                            setNewsletterForm((prev) => ({
                              ...prev,
                              items: [
                                ...prev.items,
                                {
                                  id: newItemId(),
                                  kind: 'custom',
                                  title: 'Ny sak',
                                  url: `${PUBLIC_APP_URL}${routes.blogg}`,
                                },
                              ],
                            }))
                          }
                        >
                          Legg til
                        </Button>
                      </div>
                      {newsletterForm.items.map((item, index) => (
                        <div key={item.id} className="space-y-2 rounded-lg border border-border p-3">
                          <Input
                            aria-label={`Tittel ${index + 1}`}
                            value={item.title}
                            onChange={(event) =>
                              setNewsletterForm((prev) => ({
                                ...prev,
                                items: prev.items.map((row) =>
                                  row.id === item.id ? { ...row, title: event.target.value } : row,
                                ),
                              }))
                            }
                          />
                          <Input
                            aria-label={`Lenke ${index + 1}`}
                            value={item.url}
                            onChange={(event) =>
                              setNewsletterForm((prev) => ({
                                ...prev,
                                items: prev.items.map((row) =>
                                  row.id === item.id ? { ...row, url: event.target.value } : row,
                                ),
                              }))
                            }
                          />
                          <ShortLinkCopyButton
                            longUrl={item.url}
                            tags={['nyhetsbrev', 'publiseringsstudio']}
                            disabled={busy}
                            onShortUrl={(shortUrl) =>
                              setNewsletterForm((prev) => ({
                                ...prev,
                                items: prev.items.map((row) =>
                                  row.id === item.id ? { ...row, url: shortUrl } : row,
                                ),
                              }))
                            }
                          />
                          <Textarea
                            aria-label={`Ingress ${index + 1}`}
                            rows={2}
                            value={item.teaser ?? ''}
                            onChange={(event) =>
                              setNewsletterForm((prev) => ({
                                ...prev,
                                items: prev.items.map((row) =>
                                  row.id === item.id
                                    ? { ...row, teaser: event.target.value }
                                    : row,
                                ),
                              }))
                            }
                          />
                        </div>
                      ))}
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="nl-schedule" className="text-sm font-medium text-foreground">
                        Planlagt utsendelse (kun notat)
                      </label>
                      <Input
                        id="nl-schedule"
                        type="datetime-local"
                        value={newsletterForm.scheduledAtLocal}
                        onChange={(event) =>
                          setNewsletterForm((prev) => ({
                            ...prev,
                            scheduledAtLocal: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <ul className="space-y-2 rounded-xl border border-border p-4">
                      <li className="text-sm font-medium text-foreground">Sjekkliste før manuell utsending</li>
                      {newsletterChecklist.map((item) => (
                        <li key={item.id} className="text-sm">
                          <span
                            className={cn(
                              'font-medium',
                              item.severity === 'fail' && 'text-destructive',
                              item.severity === 'warn' && 'text-amber-800 dark:text-amber-200',
                              item.severity === 'pass' && 'text-foreground',
                            )}
                          >
                            {item.label}
                          </span>
                          <span className="text-muted-foreground"> — {item.detail}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        className="min-h-11"
                        disabled={busy || newsletterTableMissing}
                        onClick={() => void saveNewsletterDraft()}
                      >
                        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                        Lagre utkast
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        className="min-h-11"
                        disabled={
                          busy ||
                          newsletterTableMissing ||
                          selectedNewsletter?.workflowStatus === 'til_godkjenning' ||
                          selectedNewsletter?.workflowStatus === 'godkjent'
                        }
                        onClick={() => void submitNewsletterForApproval()}
                      >
                        Send til utkastkø
                      </Button>
                      {selectedNewsletter?.workflowStatus === 'til_godkjenning' ? (
                        <Link
                          href={`${adminHubRoutes.godkjenning}?type=publisering&item=${encodeURIComponent(`nyhetsbrev-utkast:${selectedNewsletter.id}`)}`}
                          className="inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm font-medium text-brand hover:bg-muted"
                        >
                          Åpne i utkastkøen
                        </Link>
                      ) : null}
                      {!newsletterExternallyApproved ? (
                        <p className="w-full text-xs text-muted-foreground">
                          Listmonk-synk aktiveres etter godkjenning i utkastkøen (ukentlig mal under
                          egen fane).
                        </p>
                      ) : null}
                      {capabilities.newsletter.listmonkAdminUrl ? (
                        <a
                          href={capabilities.newsletter.listmonkAdminUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-4 text-sm font-medium text-foreground hover:bg-muted"
                        >
                          Åpne Listmonk
                          <ExternalLink className="size-4" aria-hidden />
                        </a>
                      ) : null}
                    </div>
                    {message && tab === 'nyhetsbrev' ? (
                      <StudioActionStatus
                        message={message}
                        tone={messageTone}
                        className="md:hidden"
                      />
                    ) : null}
                    <p className="text-xs text-muted-foreground">
                      Studioet sender aldri test-e-poster eller kampanjer — bare utkast og sjekkliste.
                    </p>
                  </div>
                  <div className="space-y-3">
                    <div className="flex gap-2">
                      {(['desktop', 'mobile'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          className={cn(
                            'min-h-11 flex-1 rounded-lg border text-sm font-medium',
                            newsletterViewport === mode
                              ? 'border-brand/40 bg-brand/5 text-brand'
                              : 'border-border text-muted-foreground',
                            VURDER_FOCUS_RING,
                          )}
                          onClick={() => setNewsletterViewport(mode)}
                        >
                          {mode === 'desktop' ? 'Desktop' : 'Mobil'}
                        </button>
                      ))}
                    </div>
                    {selectedNewsletter.bodyHtml.trim() ? (
                      <WeeklyHtmlSandboxPreview
                        html={selectedNewsletter.bodyHtml}
                        title="Nyhetsbrev HTML"
                        className="h-[min(70vh,36rem)] w-full rounded-lg border border-border bg-white"
                      />
                    ) : (
                      <NewsletterEmailPreview
                        subject={newsletterForm.subject}
                        preheader={newsletterForm.preheader}
                        introText={newsletterForm.introText}
                        items={newsletterForm.items}
                        viewport={newsletterViewport}
                      />
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function defaultNewsletterItems(
  seed?: Props['seedRelated'],
): NewsletterDraftItem[] {
  if (!seed) return [];
  const url =
    seed.kind === 'sak'
      ? `${PUBLIC_APP_URL}${routes.sak(seed.id)}`
      : `${PUBLIC_APP_URL}${routes.bloggPost(seed.id)}`;
  return [
    {
      id: newItemId(),
      kind: seed.kind,
      title: seed.title,
      url,
    },
  ];
}

function toLocalInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  return utcIsoToOsloLocalInput(iso);
}

function fromLocalInputValue(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const date = osloLocalDateTimeToUtcDate(trimmed);
  if (!date) return null;
  return date.toISOString();
}

function normalizeSomeLinkUrl(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function BlogShortLinkField() {
  const [blogUrl, setBlogUrl] = useState(`${PUBLIC_APP_URL}${routes.blogg}`);
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <div className="min-w-0 flex-1 space-y-1">
        <label htmlFor="blog-short-link-url" className="text-sm font-medium text-foreground">
          Artikkel-URL
        </label>
        <Input
          id="blog-short-link-url"
          value={blogUrl}
          onChange={(event) => setBlogUrl(event.target.value)}
          className="min-h-11"
        />
      </div>
      <ShortLinkCopyButton longUrl={blogUrl} tags={['blogg', 'publiseringsstudio']} />
    </div>
  );
}

function StudioActionStatus({
  message,
  tone,
  className,
}: {
  message: string;
  tone: 'success' | 'error' | 'info';
  className?: string;
}) {
  return (
    <p
      className={cn(
        'rounded-lg border px-3 py-2 text-sm',
        tone === 'error'
          ? 'border-destructive/40 bg-destructive/10 text-destructive'
          : tone === 'success'
            ? 'border-border bg-muted/40 text-foreground'
            : 'border-border text-muted-foreground',
        className,
      )}
      role="status"
      aria-live="polite"
      data-testid="publiseringsstudio-action-status"
    >
      {message}
    </p>
  );
}

async function readPublishingStudioJson<T>(
  res: Response,
): Promise<{ ok: boolean; data: T | null; error: string | null }> {
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    return {
      ok: false,
      data: null,
      error: `Serveren svarte uventet (HTTP ${res.status}). Last siden på nytt og prøv igjen.`,
    };
  }
  const record =
    body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  const errorText = typeof record?.error === 'string' ? record.error : null;
  if (!res.ok) {
    return {
      ok: false,
      data: null,
      error: errorText ?? `Forespørselen feilet (HTTP ${res.status}).`,
    };
  }
  return { ok: true, data: body as T, error: null };
}