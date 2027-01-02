'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { BlogQueueEntryLinks } from '@/components/admin/publishing-studio/blog-queue-entry-links';
import { BlogDraftReview } from '@/components/admin/blog-draft-review';
import { AboutBlogAdminPanels } from '@/components/admin/about-blog-admin-panels';
import { OrdVsHandlingClient } from '@/components/admin/ord-vs-handling/ord-vs-handling-client';
import { WeeklyNewsletterBuilder } from '@/components/admin/publishing-studio/weekly-newsletter-builder';
import { ExternalLink, Loader2, Plus, Sparkles } from 'lucide-react';
import { PublishingStudioTabBar } from '@/components/admin/publishing-studio/publishing-studio-tab-bar';
import { usePublishingStudioTab } from '@/components/admin/publishing-studio/use-publishing-studio-tab';
import { PublishingIntegrationStatusBanner } from '@/components/admin/publishing-studio/integration-status-banner';
import {
  SomeDraftEditorPanel,
  type SomeDraftFormState,
} from '@/components/admin/publishing-studio/some-draft-editor-panel';
import { StudioActionStatus } from '@/components/admin/publishing-studio/studio-action-status';
import { StudioMobileCollapsible } from '@/components/admin/publishing-studio/studio-mobile-collapsible';
import { NewsletterEmailPreview } from '@/components/admin/publishing-studio/newsletter-email-preview';
import { WeeklyHtmlSandboxPreview } from '@/components/admin/publishing-studio/weekly-html-sandbox-preview';
import { WorkflowStatusBadge } from '@/components/admin/publishing-studio/workflow-status-badge';
import { PublishingCaseSuggestionsPanel } from '@/components/admin/publishing-studio/publishing-case-suggestions-panel';
import { SomePublishModal } from '@/components/admin/publishing-studio/some-publish-modal';
import { SomeDraftsInbox } from '@/components/admin/publishing-studio/some-drafts-inbox';
import {
  classifyAllSomeDrafts,
  resolveDraftCaseKey,
} from '@/lib/admin/publishing-studio/some-case-inbox';
import {
  compareDraftCanonicalPreference,
  groupSomeDraftsIntoCaseSuggestions,
  type SomeCaseSuggestion,
} from '@/lib/admin/publishing-studio/case-suggestions';
import { ShortLinkCopyButton } from '@/components/admin/publishing-studio/short-link-copy-button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { pickStudioDraftId } from '@/lib/admin/publishing-studio/draft-entry';
import { publishingDraftApprovedForExternalSync } from '@/lib/admin/publishing-studio/draft-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import Link from 'next/link';
import {
  PUBLISHING_STUDIO_UI_SOME_CHANNELS,
  PUBLISHING_SOME_CHANNELS,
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
  publiseringsstudioWeeklyDraftHref,
  publiseringsstudioApprovalHref,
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
  initialSomeDraftId?: string | null;
  initialNewsletterDraftId?: string | null;
};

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
  initialSomeDraftId = null,
  initialNewsletterDraftId = null,
}: Props) {
  const tablistId = useId();
  const [tab, setTab] = usePublishingStudioTab(initialTab);
  const [someDrafts, setSomeDrafts] = useState(initialSomeDrafts);
  const [newsletterDrafts, setNewsletterDrafts] = useState(initialNewsletterDrafts);
  const [selectedSomeId, setSelectedSomeId] = useState<string | null>(
    () => pickStudioDraftId(initialSomeDrafts, initialSomeDraftId),
  );
  const [selectedNewsletterId, setSelectedNewsletterId] = useState<string | null>(() =>
    pickStudioDraftId(initialNewsletterDrafts, initialNewsletterDraftId),
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageTone, setMessageTone] = useState<'success' | 'error' | 'info'>('info');
  const [someSheetOpen, setSomeSheetOpen] = useState(false);
  const linkedSomeAvailable = initialSomeDraftId !== null &&
    pickStudioDraftId(initialSomeDrafts, initialSomeDraftId) !== null;
  useEffect(() => {
    if (!linkedSomeAvailable || window.innerWidth >= 1024) return;
    // A direct link opens its actual editor on mobile as a normal row selection would.
    const timer = window.setTimeout(() => setSomeSheetOpen(true), 0);
    return () => window.clearTimeout(timer);
  }, [linkedSomeAvailable]);
  const listScrollYRef = useRef(0);
  const draftFormCacheRef = useRef<Map<string, SomeDraftFormState>>(new Map());
  const [caseSuggestionsCount, setCaseSuggestionsCount] = useState(0);
  const [publishModalSuggestion, setPublishModalSuggestion] = useState<SomeCaseSuggestion | null>(
    null,
  );
  const [undoArchiveBatch, setUndoArchiveBatch] = useState<
    Array<{ id: string; workflowStatus: SomeDraftRow['workflowStatus'] }>
  | null>(null);
  const [archiveUndoMessage, setArchiveUndoMessage] = useState<string | null>(null);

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

  const caseDraftsForSelected = useMemo(() => {
    if (!selectedSome) return [] as SomeDraftRow[];
    const caseKey = resolveDraftCaseKey(selectedSome);
    const activeDrafts = someDrafts.filter((d) => d.workflowStatus !== 'avvist');
    const { classifications } = classifyAllSomeDrafts(activeDrafts);
    const candidates = activeDrafts.filter(
      (d) =>
        resolveDraftCaseKey(d) === caseKey && !classifications.get(d.id)?.superficial,
    );
    const byChannel = new Map<PublishingSomeChannel, SomeDraftRow>();
    for (const draft of candidates) {
      const current = byChannel.get(draft.channel);
      if (!current || compareDraftCanonicalPreference(current, draft) > 0) {
        byChannel.set(draft.channel, draft);
      }
    }
    return [...byChannel.values()].sort((a, b) => a.channel.localeCompare(b.channel));
  }, [selectedSome, someDrafts]);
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

  const someFormDirty = useMemo(() => {
    if (!selectedSome) return false;
    const formTags = someForm.hashtagsText.split(/\s+/).filter(Boolean).join(' ');
    const draftTags = selectedSome.hashtags.join(' ');
    const formScheduled = fromLocalInputValue(someForm.scheduledAtLocal);
    const draftScheduled = selectedSome.scheduledAt ?? null;
    const threadEqual =
      JSON.stringify(someForm.threadParts) ===
      JSON.stringify(
        selectedSome.threadParts.length > 0
          ? [...selectedSome.threadParts].sort((a, b) => a.partIndex - b.partIndex)
          : [{ partIndex: 0, bodyText: selectedSome.bodyText }],
      );
    return (
      someForm.channel !== selectedSome.channel ||
      !threadEqual ||
      (someForm.linkUrl ?? '') !== (selectedSome.linkUrl ?? '') ||
      formTags !== draftTags ||
      (someForm.relatedTitle ?? '') !== (selectedSome.relatedTitle ?? '') ||
      someForm.relatedKind !== selectedSome.relatedKind ||
      (someForm.relatedId ?? '') !== (selectedSome.relatedId ?? '') ||
      (formScheduled ?? null) !== (draftScheduled ?? null)
    );
  }, [selectedSome, someForm]);

  const openSomeSheetIfMobile = useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSomeSheetOpen(true);
    }
  }, []);

  const handleSomeDraftSelect = useCallback(
    (draft: SomeDraftRow) => {
      if (selectedSomeId && selectedSomeId !== draft.id) {
        draftFormCacheRef.current.set(selectedSomeId, someForm);
      }
      listScrollYRef.current = typeof window !== 'undefined' ? window.scrollY : 0;
      setSelectedSomeId(draft.id);
      const cached = draftFormCacheRef.current.get(draft.id);
      if (cached) setSomeForm(cached);
      else syncSomeForm(draft);
      openSomeSheetIfMobile();
    },
    [openSomeSheetIfMobile, selectedSomeId, someForm, syncSomeForm],
  );

  const caseSuggestionForSelected = useMemo(() => {
    if (!selectedSome) return null;
    const caseKey = resolveDraftCaseKey(selectedSome);
    const forCase = someDrafts.filter(
      (d) => d.workflowStatus !== 'avvist' && resolveDraftCaseKey(d) === caseKey,
    );
    return groupSomeDraftsIntoCaseSuggestions(forCase).find((row) => row.caseKey === caseKey) ?? null;
  }, [selectedSome, someDrafts]);

  const openManualPublishForCase = useCallback(() => {
    if (!caseSuggestionForSelected) {
      setStudioMessage('Fant ingen publiserbar sak for valgt utkast.', 'error');
      return;
    }
    const confirmed = window.confirm(
      'Manuell publisering til X og/eller Bluesky. Ingenting sendes før du bekrefter i dialogen — ingen auto-publisering.',
    );
    if (!confirmed) return;
    setSomeSheetOpen(false);
    setPublishModalSuggestion(caseSuggestionForSelected);
  }, [caseSuggestionForSelected, setStudioMessage]);

  const handleSomeSheetOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        listScrollYRef.current = typeof window !== 'undefined' ? window.scrollY : 0;
        setSomeSheetOpen(true);
        return;
      }
      if (someFormDirty) {
        const confirmClose = window.confirm(
          'Du har ulagrede endringer. Vil du lukke uten å lagre?',
        );
        if (!confirmClose) return;
      }
      setSomeSheetOpen(false);
      const y = listScrollYRef.current;
      requestAnimationFrame(() => {
        window.scrollTo({ top: y, left: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
      });
    },
    [someFormDirty],
  );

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
          openSomeSheetIfMobile();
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

  const archiveWeakSomeDrafts = async (ids: string[]) => {
    if (ids.length === 0) return;
    const eligible = ids.filter((id) => {
      const draft = someDrafts.find((d) => d.id === id);
      return (
        draft &&
        (draft.workflowStatus === 'draft' || draft.workflowStatus === 'til_godkjenning')
      );
    });
    if (eligible.length === 0) return;

    const previousStatus = eligible.map((id) => {
      const draft = someDrafts.find((d) => d.id === id)!;
      return { id, workflowStatus: draft.workflowStatus };
    });

    setBusy(true);
    setStudioMessage(null, 'info');
    setUndoArchiveBatch(null);
    setArchiveUndoMessage(null);
    let archived = 0;
    let failed = 0;
    const succeeded = new Set<string>();
    try {
      for (const id of eligible) {
        const res = await fetch(
          `/api/admin/publishing-studio/some-drafts/${encodeURIComponent(id)}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ workflow_status: 'avvist' }),
          },
        );
        if (!res.ok) {
          failed += 1;
          continue;
        }
        archived += 1;
        succeeded.add(id);
      }
      if (succeeded.size > 0) {
        setSomeDrafts((prev) =>
          prev.map((d) =>
            succeeded.has(d.id) ? { ...d, workflowStatus: 'avvist' as const } : d,
          ),
        );
        if (selectedSomeId && succeeded.has(selectedSomeId)) {
          setSelectedSomeId(null);
          setSomeSheetOpen(false);
        }
        const restored = previousStatus.filter((item) => succeeded.has(item.id));
        setUndoArchiveBatch(restored);
        setArchiveUndoMessage(
          failed > 0
            ? `${archived} utkast arkivert. ${failed} ble ikke endret.`
            : `${archived} utkast arkivert.`,
        );
      } else if (failed > 0) {
        setArchiveUndoMessage(`${failed} utkast ble ikke arkivert.`);
      }
    } finally {
      setBusy(false);
    }
  };

  const undoWeakArchive = async () => {
    if (!undoArchiveBatch?.length) return;
    setBusy(true);
    const restoredIds = new Set<string>();
    let refused = 0;
    try {
      for (const item of undoArchiveBatch) {
        const res = await fetch(`/api/admin/publishing-studio/some-drafts/${encodeURIComponent(item.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workflow_status: item.workflowStatus }),
        });
        if (!res.ok) {
          refused += 1;
          continue;
        }
        restoredIds.add(item.id);
      }
      if (restoredIds.size > 0) {
        setSomeDrafts((prev) =>
          prev.map((d) => {
            const restore = undoArchiveBatch.find(
              (item) => item.id === d.id && restoredIds.has(item.id),
            );
            return restore ? { ...d, workflowStatus: restore.workflowStatus } : d;
          }),
        );
      }
      setUndoArchiveBatch(null);
      setArchiveUndoMessage(
        refused > 0
          ? `${restoredIds.size} gjenopprettet. ${refused} ble ikke angret på server.`
          : 'Arkivering angret.',
      );
      if (restoredIds.size > 0 && refused === 0) {
        window.setTimeout(() => setArchiveUndoMessage(null), 3_500);
      }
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
      setSomeSheetOpen(false);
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
      openSomeSheetIfMobile();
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

  const saveSomeDraft = async (): Promise<boolean> => {
    if (!selectedSome) {
      setStudioMessage('Velg et utkast før du lagrer.', 'error');
      return false;
    }
    if (!linkCheck.ok) {
      setStudioMessage(linkCheck.message, 'error');
      return false;
    }
    const scheduledAt = fromLocalInputValue(someForm.scheduledAtLocal);
    if (someForm.scheduledAtLocal.trim() && !scheduledAt) {
      setStudioMessage(
        'Planlagt tid er ugyldig. Velg dato og klokkeslett på nytt (Europe/Oslo).',
        'error',
      );
      return false;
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
        return false;
      }
      setSomeDrafts((prev) =>
        prev.map((d) => (d.id === json.data!.draft!.id ? json.data!.draft! : d)),
      );
      syncSomeForm(json.data.draft);
      draftFormCacheRef.current.delete(json.data.draft.id);
      setStudioMessage('SoMe-utkast lagret.', 'success');
      return true;
    } catch {
      setStudioMessage('Kunne ikke lagre SoMe-utkast — nettverksfeil. Prøv igjen.', 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const saveAndSubmitSomeForApproval = async () => {
    const saved = await saveSomeDraft();
    if (!saved) return;
    await submitSomeForApproval();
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
    <div className="space-y-6 max-md:space-y-3" lang="nb-NO">
      <PublishingIntegrationStatusBanner capabilities={capabilities} />

      <PublishingStudioTabBar activeTab={tab} id={tablistId} onSelect={setTab} />

      <div role="tabpanel" id={`${tablistId}-panel`} aria-labelledby={`${tablistId}-tab-${tab}`} className="min-w-0 space-y-4">
      {message ? (
        <StudioActionStatus message={message} tone={messageTone} className="hidden md:block" />
      ) : null}

      {tab === 'godkjenning' ? (
        <p role="status" className="text-sm text-muted-foreground">Laster godkjenning …</p>
      ) : tab === 'blogg' ? (
        <section className="space-y-4" aria-labelledby={`${tablistId}-blogg`}>
          <h3 id={`${tablistId}-blogg`} className="text-base font-semibold text-foreground">
            Bloggutkast til vurdering
          </h3>
          <BlogQueueEntryLinks />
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
        <section
          className="space-y-3 lg:grid lg:grid-cols-[minmax(0,min(22rem,100%))_minmax(0,1fr)] lg:gap-6 lg:space-y-0"
          aria-labelledby={`${tablistId}-some`}
        >
          <div className="min-w-0 space-y-3">
            {initialSomeDraftId !== null && !selectedSome ? (
              <p role="status" className="rounded-xl border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
                Kunne ikke åpne SoMe-utkastet fra lenken. Det kan være arkivert eller utilgjengelig.
                Ingen andre utkast er valgt. Velg eventuelt et utkast i listen.
              </p>
            ) : null}
            <SomeDraftsInbox
              drafts={someDrafts}
              selectedId={selectedSomeId}
              onSelect={handleSomeDraftSelect}
              onArchiveWeakDrafts={archiveWeakSomeDrafts}
              archiveBusy={busy}
              headerSlot={
                <>
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <h3
                      id={`${tablistId}-some`}
                      className="text-base font-semibold text-foreground max-md:text-[0.9375rem]"
                    >
                      SoMe-utkast per sak
                    </h3>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-10 shrink-0 gap-1.5"
                      disabled={busy || someTableMissing}
                      data-testid="some-drafts-new-button"
                      onClick={() => void createSomeDraft()}
                    >
                      <Plus className="size-4" aria-hidden />
                      Nytt utkast
                    </Button>
                  </div>
                  {someTableMissing ? (
                    <p className="text-sm text-muted-foreground">
                      Tabellen for SoMe-utkast mangler (venter på database-migrering).
                    </p>
                  ) : null}
                  <StudioMobileCollapsible
                    title="Generer forslag (X + Bluesky)"
                    defaultOpen={false}
                    testId="some-motor-collapsible"
                  >
                    <div className="space-y-2">
                      <Button
                        type="button"
                        variant="secondary"
                        className="min-h-11 w-full justify-start gap-2"
                        disabled={busy || someTableMissing}
                        onClick={() => void runSomeMotor()}
                      >
                        <Sparkles className="size-4" aria-hidden />
                        Kjør motoren
                      </Button>
                      <p className="text-xs text-muted-foreground">
                        Motoren lager kun lokale utkast. Ingen automatisk publisering til Postiz.
                      </p>
                    </div>
                  </StudioMobileCollapsible>
                </>
              }
            />
            {!someTableMissing ? (
              <StudioMobileCollapsible
                className="lg:hidden"
                title="Autopublisering (prøve) og planlagte innlegg"
                count={caseSuggestionsCount}
                defaultOpen={false}
                testId="some-case-suggestions-mobile"
              >
                <PublishingCaseSuggestionsPanel onSummaryChange={setCaseSuggestionsCount} />
              </StudioMobileCollapsible>
            ) : null}
          </div>

          <div className="hidden space-y-6 lg:block">
            {!someTableMissing ? (
              <StudioMobileCollapsible
                title="Autopublisering (prøve) og planlagte innlegg"
                count={caseSuggestionsCount}
                defaultOpen={false}
                testId="some-case-suggestions-desktop"
              >
                <PublishingCaseSuggestionsPanel onSummaryChange={setCaseSuggestionsCount} />
              </StudioMobileCollapsible>
            ) : null}
            {!selectedSome ? (
              <p className="text-sm text-muted-foreground">
                Velg et utkast eller opprett et nytt for å begynne.
              </p>
            ) : (
              <SomeDraftEditorPanel
                selectedSome={selectedSome}
                caseChannelDrafts={caseDraftsForSelected}
                onSelectCaseChannelDraft={handleSomeDraftSelect}
                someForm={someForm}
                setSomeForm={setSomeForm}
                someChannelOptions={someChannelOptions}
                composedSome={composedSome}
                lengthInfo={lengthInfo}
                linkCheck={linkCheck}
                hashtagCheck={hashtagCheck}
                selectedSomeFactReceipt={selectedSomeFactReceipt}
                busy={busy}
                someTableMissing={someTableMissing}
                someExternallyApproved={someExternallyApproved}
                capabilities={capabilities}
                somePostsTodayOslo={somePostsTodayOslo}
                postizCalendarConfigured={postizCalendarConfigured}
                message={message}
                messageTone={messageTone}
                onSave={() => void saveSomeDraft()}
                onSubmitForApproval={() => void submitSomeForApproval()}
                onSaveAndSubmit={() => void saveAndSubmitSomeForApproval()}
                onPublishCase={openManualPublishForCase}
                onSendToPostiz={() => void sendSomeDraftToPostiz()}
                onReject={() => void rejectSomeDraft()}
              />
            )}
          </div>

          <Sheet open={someSheetOpen} onOpenChange={handleSomeSheetOpenChange}>
            <SheetContent
              side="bottom"
              className="z-[60] max-h-[min(92dvh,48rem)] gap-0 overflow-hidden p-0 pb-[calc(var(--admin-mobile-bottom-nav-height,3.5rem)+env(safe-area-inset-bottom))] lg:hidden"
              data-testid="some-draft-editor-sheet"
            >
              <SheetTitle className="sr-only">Rediger SoMe-utkast</SheetTitle>
              <div className="max-h-[inherit] overflow-y-auto overscroll-contain px-4 pb-4 pt-2">
                {selectedSome ? (
                  <SomeDraftEditorPanel
                    selectedSome={selectedSome}
                    caseChannelDrafts={caseDraftsForSelected}
                    onSelectCaseChannelDraft={handleSomeDraftSelect}
                    someForm={someForm}
                    setSomeForm={setSomeForm}
                    someChannelOptions={someChannelOptions}
                    composedSome={composedSome}
                    lengthInfo={lengthInfo}
                    linkCheck={linkCheck}
                    hashtagCheck={hashtagCheck}
                    selectedSomeFactReceipt={selectedSomeFactReceipt}
                    busy={busy}
                    someTableMissing={someTableMissing}
                    someExternallyApproved={someExternallyApproved}
                    capabilities={capabilities}
                    somePostsTodayOslo={somePostsTodayOslo}
                    postizCalendarConfigured={postizCalendarConfigured}
                    message={message}
                    messageTone={messageTone}
                    collapsibleExtras
                    compactActions
                    dropdownInSheet
                    onSave={() => void saveSomeDraft()}
                    onSubmitForApproval={() => void submitSomeForApproval()}
                    onSaveAndSubmit={() => void saveAndSubmitSomeForApproval()}
                    onPublishCase={openManualPublishForCase}
                    onSendToPostiz={() => void sendSomeDraftToPostiz()}
                    onReject={() => void rejectSomeDraft()}
                  />
                ) : (
                  <p className="py-8 text-sm text-muted-foreground">
                    Velg et utkast i listen for å redigere.
                  </p>
                )}
              </div>
            </SheetContent>
          </Sheet>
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
            {initialNewsletterDraftId !== null && !selectedNewsletter ? (
              <p role="status" className="rounded-xl border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
                Kunne ikke åpne nyhetsbrev-utkastet fra lenken. Det kan være arkivert eller utilgjengelig.
                Ingen andre utkast er valgt. Velg eventuelt et utkast i listen.
              </p>
            ) : null}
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
                          href={publiseringsstudioApprovalHref({ type: 'publisering', item: `nyhetsbrev-utkast:${selectedNewsletter.id}` })}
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

      <SomePublishModal
        open={publishModalSuggestion !== null}
        suggestion={publishModalSuggestion}
        onClose={() => setPublishModalSuggestion(null)}
        onPublished={() => setStudioMessage('Publiseringsjobb opprettet (manuell flyt).', 'success')}
      />
      {archiveUndoMessage ? (
        <div
          className="pointer-events-auto fixed bottom-[calc(var(--admin-mobile-bottom-nav-height,3.5rem)+0.75rem)] left-1/2 z-[85] flex max-w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm shadow-lg lg:bottom-6"
          role="status"
          data-testid="some-drafts-archive-undo"
        >
          <span className="text-foreground">{archiveUndoMessage}</span>
          {undoArchiveBatch && undoArchiveBatch.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-9"
              onClick={() => void undoWeakArchive()}
            >
              Angre
            </Button>
          ) : null}
        </div>
      ) : null}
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