'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import type { WeeklyNewsletterDraft } from '@/lib/admin/publishing-studio/weekly-newsletter/types';
import type { PublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';
import { publishingDraftApprovedForExternalSync } from '@/lib/admin/publishing-studio/draft-state';
import type { PublishingWorkflowStatus } from '@/lib/admin/publishing-studio/draft-state';
import type { NewsletterDraftRow } from '@/lib/admin/publishing-studio/service';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { PUBLIC_APP_URL, routes } from '@/lib/routes';
import { WeeklyHtmlSandboxPreview } from '@/components/admin/publishing-studio/weekly-html-sandbox-preview';
import { WorkflowStatusBadge } from '@/components/admin/publishing-studio/workflow-status-badge';
import {
  publiseringsstudioWeeklyDraftHref,
  type PublishingStudioTab,
} from '@/lib/admin/publishing-studio/navigation';
import { weeklyNewsletterDraftFromNewsletterRow } from '@/lib/admin/publishing-studio/weekly-newsletter/from-newsletter-row';

type WeeklyNewsletterApiPaths = {
  weeklyGenerate: string;
  newsletterDrafts: string;
  newsletterDraft: (id: string) => string;
  weeklyListmonk: string;
};

export type WeeklyNewsletterReopenableDraft = {
  id: string;
  subject: string;
  workflowStatus: PublishingWorkflowStatus;
  updatedAt: string;
};

type Props = {
  capabilities: PublishingStudioCapabilities;
  apiPaths?: WeeklyNewsletterApiPaths;
  initialOpenDraftId?: string | null;
  reopenableDrafts?: WeeklyNewsletterReopenableDraft[];
  weeklyDraftUrlParam?: string;
};

const WEEKLY_ITEM_ID = 'weekly-html';

function buildNewsletterPayload(draft: WeeklyNewsletterDraft) {
  const weeklyLanding = `${PUBLIC_APP_URL.replace(/\/$/, '')}${routes.blogg}`;
  return {
    subject: draft.subject,
    preheader: draft.preheader,
    intro_text: draft.preheader,
    body_html: draft.html,
    weekly_sources: draft.sources,
    items: [
      {
        id: WEEKLY_ITEM_ID,
        kind: 'custom' as const,
        title: draft.subject.trim() || 'Ukens nyhetsbrev',
        url: weeklyLanding,
        teaser: 'Ukens nyhetsbrev generert fra fast mal',
      },
    ],
  };
}

export function WeeklyNewsletterBuilder({
  capabilities,
  apiPaths,
  initialOpenDraftId = null,
  reopenableDrafts = [],
  weeklyDraftUrlParam = 'ukentlig',
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const paths = useMemo<WeeklyNewsletterApiPaths>(
    () =>
      apiPaths ?? {
        weeklyGenerate: '/api/admin/publishing-studio/weekly-newsletter/generate',
        newsletterDrafts: '/api/admin/publishing-studio/newsletter-drafts',
        newsletterDraft: (id) =>
          `/api/admin/publishing-studio/newsletter-drafts/${encodeURIComponent(id)}`,
        weeklyListmonk: '/api/admin/publishing-studio/weekly-newsletter/listmonk',
      },
    [apiPaths],
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [draft, setDraft] = useState<WeeklyNewsletterDraft | null>(null);
  const [savedDraftId, setSavedDraftId] = useState<string | null>(null);
  const [workflowStatus, setWorkflowStatus] = useState<PublishingWorkflowStatus | null>(null);
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('mobile');

  const syncWeeklyDraftUrl = useCallback(
    (draftId: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('fane', 'ukens-nyhetsbrev' satisfies PublishingStudioTab);
      if (draftId) {
        params.set(weeklyDraftUrlParam, draftId);
      } else {
        params.delete(weeklyDraftUrlParam);
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams, weeklyDraftUrlParam],
  );

  const refreshWorkflowStatusOnly = useCallback(async () => {
    if (!savedDraftId) return;
    try {
      const res = await fetch(paths.newsletterDraft(savedDraftId), { cache: 'no-store' });
      const json = (await res.json()) as { draft?: NewsletterDraftRow; error?: string };
      if (!res.ok || !json.draft) return;
      setWorkflowStatus(json.draft.workflowStatus);
    } catch {
      // ignorer
    }
  }, [paths, savedDraftId]);

  const loadSavedDraftContent = useCallback(async () => {
    if (!savedDraftId) return;
    try {
      const res = await fetch(paths.newsletterDraft(savedDraftId), { cache: 'no-store' });
      const json = (await res.json()) as { draft?: NewsletterDraftRow; error?: string };
      if (!res.ok || !json.draft) return;
      setWorkflowStatus(json.draft.workflowStatus);
      const weekly = weeklyNewsletterDraftFromNewsletterRow(json.draft);
      if (weekly) {
        setDraft(weekly);
      }
    } catch {
      // ignorer — bruker kan lagre på nytt
    }
  }, [paths, savedDraftId]);

  const openSavedDraft = useCallback(
    async (draftId: string) => {
      setBusy(true);
      setMessage(null);
      try {
        const res = await fetch(paths.newsletterDraft(draftId), { cache: 'no-store' });
        const json = (await res.json()) as { draft?: NewsletterDraftRow; error?: string };
        if (!res.ok || !json.draft) {
          setMessage(json.error ?? 'Kunne ikke åpne lagret utkast.');
          return;
        }
        const weekly = weeklyNewsletterDraftFromNewsletterRow(json.draft);
        if (!weekly) {
          setMessage('Utkastet mangler ukentlig HTML — generer eller lagre på nytt.');
          return;
        }
        setSavedDraftId(json.draft.id);
        setWorkflowStatus(json.draft.workflowStatus);
        setDraft(weekly);
        syncWeeklyDraftUrl(json.draft.id);
        setMessage('Åpnet lagret ukentlig utkast.');
      } finally {
        setBusy(false);
      }
    },
    [paths, syncWeeklyDraftUrl],
  );

  useEffect(() => {
    void loadSavedDraftContent();
  }, [loadSavedDraftContent]);

  useEffect(() => {
    const onFocus = () => {
      void refreshWorkflowStatusOnly();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshWorkflowStatusOnly();
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refreshWorkflowStatusOnly]);

  useEffect(() => {
    const fromUrl = searchParams.get(weeklyDraftUrlParam)?.trim();
    const targetId = fromUrl || initialOpenDraftId?.trim() || null;
    if (!targetId || targetId === savedDraftId) return;
    if (draft && !savedDraftId) return;
    void openSavedDraft(targetId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- kun når URL/initial id endres
  }, [draft, initialOpenDraftId, savedDraftId, searchParams, weeklyDraftUrlParam]);

  const generate = useCallback(async () => {
    setBusy(true);
    setMessage(null);
    setSavedDraftId(null);
    setWorkflowStatus(null);
    syncWeeklyDraftUrl(null);
    try {
      const res = await fetch(paths.weeklyGenerate, {
        method: 'POST',
        credentials: 'same-origin',
      });
      const json = (await res.json()) as { draft?: WeeklyNewsletterDraft; error?: string };
      if (!res.ok || !json.draft) {
        setMessage(json.error ?? 'Kunne ikke generere ukens nyhetsbrev.');
        return;
      }
      setDraft(json.draft);
      setMessage('Utkast generert fra verifiserte tall og kilder.');
    } finally {
      setBusy(false);
    }
  }, [paths.weeklyGenerate, syncWeeklyDraftUrl]);

  const saveLocalDraft = useCallback(async () => {
    if (!draft) return;
    setBusy(true);
    setMessage(null);
    try {
      const payload = buildNewsletterPayload(draft);
      const url = savedDraftId ? paths.newsletterDraft(savedDraftId) : paths.newsletterDrafts;
      const method = savedDraftId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        draft?: { id: string; workflowStatus: PublishingWorkflowStatus };
        error?: string;
      };
      if (!res.ok || !json.draft) {
        setMessage(json.error ?? 'Kunne ikke lagre lokalt utkast.');
        return;
      }
      setSavedDraftId(json.draft.id);
      setWorkflowStatus(json.draft.workflowStatus);
      syncWeeklyDraftUrl(json.draft.id);
      setMessage('Lagret som nyhetsbrev-utkast. Send til utkastkø når du er klar.');
    } finally {
      setBusy(false);
    }
  }, [draft, paths, savedDraftId, syncWeeklyDraftUrl]);

  const submitForApproval = useCallback(async () => {
    if (!savedDraftId) {
      setMessage('Lagre utkastet lokalt først.');
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(paths.newsletterDraft(savedDraftId), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ workflow_status: 'til_godkjenning' }),
      });
      const json = (await res.json()) as {
        draft?: { workflowStatus: PublishingWorkflowStatus };
        error?: string;
      };
      if (!res.ok) {
        setMessage(json.error ?? 'Kunne ikke sende til utkastkøen.');
        return;
      }
      setWorkflowStatus(json.draft?.workflowStatus ?? 'til_godkjenning');
      setMessage('Sendt til utkastkøen for godkjenning.');
    } finally {
      setBusy(false);
    }
  }, [paths, savedDraftId]);

  const sendListmonkDraft = useCallback(async () => {
    if (!savedDraftId) {
      setMessage('Lagre utkastet først.');
      return;
    }
    if (!capabilities.newsletter.listmonkSyncAvailable) {
      setMessage('Listmonk API er ikke konfigurert i miljøet.');
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const statusRes = await fetch(paths.newsletterDraft(savedDraftId), { cache: 'no-store' });
      const statusJson = (await statusRes.json()) as { draft?: NewsletterDraftRow };
      const currentStatus = statusJson.draft?.workflowStatus ?? workflowStatus;
      if (statusJson.draft) {
        setWorkflowStatus(statusJson.draft.workflowStatus);
      }
      if (!currentStatus || !publishingDraftApprovedForExternalSync(currentStatus)) {
        setMessage('Utkastet må godkjennes i utkastkøen før Listmonk.');
        return;
      }

      const res = await fetch(paths.weeklyListmonk, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ newsletter_draft_id: savedDraftId }),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setMessage(json.error ?? 'Kunne ikke sende utkast til Listmonk.');
        return;
      }
      setMessage(json.message ?? 'Utkast opprettet i Listmonk (kun draft).');
      await refreshWorkflowStatusOnly();
    } finally {
      setBusy(false);
    }
  }, [
    capabilities.newsletter.listmonkSyncAvailable,
    paths,
    refreshWorkflowStatusOnly,
    savedDraftId,
    workflowStatus,
  ]);

  return (
    <div className="space-y-6" lang="nb-NO">
      <div className="rounded-xl border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
        Fem seksjoner etter godkjent mal: sak, søk/trafikk, Ord vs. handling, folkemening og
        høringer. Tall hentes deterministisk først; kort «hvorfor»-tekst bruker lokal AI på klever
        med fallback. Listmonk får alltid{' '}
        <code className="rounded bg-muted px-1 py-0.5 text-xs">status: draft</code> — aldri
        auto-send, og kun etter godkjenning i{' '}
        <Link href={adminHubRoutes.godkjenning} className="text-brand underline">
          utkastkøen
        </Link>
        .
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" className="min-h-11" disabled={busy} onClick={() => void generate()}>
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Generer ukens utkast
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={busy || !draft}
          onClick={() => void saveLocalDraft()}
        >
          Lagre som utkast
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="min-h-11"
          disabled={busy || !savedDraftId || workflowStatus === 'til_godkjenning'}
          onClick={() => void submitForApproval()}
        >
          Send til utkastkø
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="min-h-11"
          disabled={busy || !savedDraftId || !capabilities.newsletter.listmonkSyncAvailable}
          onClick={() => void sendListmonkDraft()}
        >
          Send utkast til Listmonk
        </Button>
        {savedDraftId && workflowStatus ? (
          <span className="inline-flex min-h-11 items-center">
            <WorkflowStatusBadge status={workflowStatus} scheduledAt={null} />
          </span>
        ) : null}
        {savedDraftId && workflowStatus === 'til_godkjenning' ? (
          <Link
            href={`${adminHubRoutes.godkjenning}?type=publisering&item=${encodeURIComponent(`nyhetsbrev-utkast:${savedDraftId}`)}`}
            className="inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm font-medium text-brand hover:bg-muted"
          >
            Åpne i utkastkøen
          </Link>
        ) : null}
      </div>

      {reopenableDrafts.length > 0 ? (
        <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-4">
          <p className="text-sm font-medium text-foreground">Lagrede ukentlige utkast</p>
          <ul className="space-y-2">
            {reopenableDrafts.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-2 text-sm">
                <button
                  type="button"
                  className="min-h-11 text-left font-medium text-brand underline disabled:opacity-50"
                  disabled={busy || row.id === savedDraftId}
                  onClick={() => void openSavedDraft(row.id)}
                >
                  {row.subject.trim() || 'Uten emne'}
                </button>
                <WorkflowStatusBadge status={row.workflowStatus} scheduledAt={null} />
                <Link
                  href={publiseringsstudioWeeklyDraftHref(row.id)}
                  className="text-xs text-muted-foreground underline"
                >
                  Lenke
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {message ? (
        <p className="text-sm text-muted-foreground" role="status" data-testid="weekly-nl-status">
          {message}
        </p>
      ) : null}

      {draft ? (
        <div className="grid gap-6 xl:grid-cols-2">
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="weekly-nl-subject" className="text-sm font-medium text-foreground">
                Emnelinje
              </label>
              <Input
                id="weekly-nl-subject"
                value={draft.subject}
                onChange={(event) =>
                  setDraft((prev) => (prev ? { ...prev, subject: event.target.value } : prev))
                }
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="weekly-nl-preheader" className="text-sm font-medium text-foreground">
                Forhåndstekst
              </label>
              <Input
                id="weekly-nl-preheader"
                value={draft.preheader}
                onChange={(event) =>
                  setDraft((prev) => (prev ? { ...prev, preheader: event.target.value } : prev))
                }
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="weekly-nl-html" className="text-sm font-medium text-foreground">
                HTML (rediger før godkjenning)
              </label>
              <Textarea
                id="weekly-nl-html"
                rows={16}
                value={draft.html}
                onChange={(event) =>
                  setDraft((prev) => (prev ? { ...prev, html: event.target.value } : prev))
                }
                className="font-mono text-xs"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Hvorfor-kilde:{' '}
              {draft.sources.searchInsight?.whySource === 'ai'
                ? 'lokal AI (klever) med tall fra Rybbit/søk'
                : 'deterministisk fallback'}
            </p>
          </div>
          <div className="space-y-3">
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={viewport === 'mobile' ? 'default' : 'outline'}
                className="min-h-11"
                onClick={() => setViewport('mobile')}
              >
                Mobil
              </Button>
              <Button
                type="button"
                size="sm"
                variant={viewport === 'desktop' ? 'default' : 'outline'}
                className="min-h-11"
                onClick={() => setViewport('desktop')}
              >
                Desktop
              </Button>
            </div>
            <div
              className={
                viewport === 'mobile'
                  ? 'mx-auto max-w-[22rem] overflow-hidden rounded-xl border border-border bg-muted/20 p-2'
                  : 'mx-auto max-w-2xl overflow-hidden rounded-xl border border-border bg-muted/20 p-2'
              }
              data-testid="weekly-nl-html-preview"
            >
              <WeeklyHtmlSandboxPreview html={draft.html} title="Ukens nyhetsbrev" />
            </div>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Generer et utkast for å forhåndsvise malen.</p>
      )}
    </div>
  );
}