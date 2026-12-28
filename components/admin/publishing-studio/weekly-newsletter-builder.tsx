'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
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

type WeeklyNewsletterApiPaths = {
  weeklyGenerate: string;
  newsletterDrafts: string;
  newsletterDraft: (id: string) => string;
  weeklyListmonk: string;
};

type Props = {
  capabilities: PublishingStudioCapabilities;
  apiPaths?: WeeklyNewsletterApiPaths;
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

export function WeeklyNewsletterBuilder({ capabilities, apiPaths }: Props) {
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

  const reloadSavedDraft = useCallback(async () => {
    if (!savedDraftId) return;
    try {
      const res = await fetch(paths.newsletterDraft(savedDraftId), { cache: 'no-store' });
      const json = (await res.json()) as { draft?: NewsletterDraftRow; error?: string };
      if (!res.ok || !json.draft) return;
      setWorkflowStatus(json.draft.workflowStatus);
      if (json.draft.bodyHtml) {
        setDraft((prev) =>
          prev
            ? {
                ...prev,
                subject: json.draft!.subject,
                preheader: json.draft!.preheader,
                html: json.draft!.bodyHtml,
              }
            : prev,
        );
      }
    } catch {
      // ignorer — bruker kan lagre på nytt
    }
  }, [paths, savedDraftId]);

  useEffect(() => {
    void reloadSavedDraft();
  }, [reloadSavedDraft]);

  const generate = useCallback(async () => {
    setBusy(true);
    setMessage(null);
    setSavedDraftId(null);
    setWorkflowStatus(null);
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
  }, [paths.weeklyGenerate]);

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
      setMessage('Lagret som nyhetsbrev-utkast. Send til utkastkø når du er klar.');
    } finally {
      setBusy(false);
    }
  }, [draft, paths, savedDraftId]);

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
      await reloadSavedDraft();
    } finally {
      setBusy(false);
    }
  }, [
    capabilities.newsletter.listmonkSyncAvailable,
    paths.weeklyListmonk,
    reloadSavedDraft,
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
          disabled={
            busy ||
            !savedDraftId ||
            !capabilities.newsletter.listmonkSyncAvailable ||
            !workflowStatus ||
            !publishingDraftApprovedForExternalSync(workflowStatus)
          }
          onClick={() => void sendListmonkDraft()}
        >
          Send utkast til Listmonk
        </Button>
        {savedDraftId && workflowStatus === 'til_godkjenning' ? (
          <Link
            href={`${adminHubRoutes.godkjenning}?type=publisering&item=${encodeURIComponent(`nyhetsbrev-utkast:${savedDraftId}`)}`}
            className="inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm font-medium text-brand hover:bg-muted"
          >
            Åpne i utkastkøen
          </Link>
        ) : null}
      </div>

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
              {draft.sources.searchInsight.whySource === 'ai'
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