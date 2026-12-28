'use client';

import { useCallback, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import type { WeeklyNewsletterDraft } from '@/lib/admin/publishing-studio/weekly-newsletter/types';
import type { PublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';
import { publishingDraftApprovedForExternalSync } from '@/lib/admin/publishing-studio/draft-state';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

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
  const [workflowStatus, setWorkflowStatus] = useState<
    'draft' | 'til_godkjenning' | 'godkjent' | null
  >(null);
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('mobile');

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
      const res = await fetch(paths.newsletterDrafts, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: draft.subject,
          preheader: draft.preheader,
          intro_text: draft.preheader,
          items: [
            {
              id: 'weekly-html',
              kind: 'custom',
              title: draft.subject,
              url: '',
              teaser: 'Ukens nyhetsbrev generert fra fast mal',
            },
          ],
        }),
      });
      const json = (await res.json()) as {
        draft?: { id: string; workflowStatus: string };
        error?: string;
      };
      if (!res.ok || !json.draft) {
        setMessage(json.error ?? 'Kunne ikke lagre lokalt utkast.');
        return;
      }
      setSavedDraftId(json.draft.id);
      setWorkflowStatus('draft');
      setMessage('Lagret som nyhetsbrev-utkast. Send til utkastkø når du er klar.');
    } finally {
      setBusy(false);
    }
  }, [draft, paths.newsletterDrafts]);

  const submitForApproval = useCallback(async () => {
    if (!savedDraftId) {
      setMessage('Lagre utkastet lokalt først.');
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(paths.newsletterDraft(savedDraftId),
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workflow_status: 'til_godkjenning' }),
        },
      );
      const json = (await res.json()) as { draft?: { workflowStatus: string }; error?: string };
      if (!res.ok) {
        setMessage(json.error ?? 'Kunne ikke sende til utkastkøen.');
        return;
      }
      setWorkflowStatus('til_godkjenning');
      setMessage('Sendt til utkastkøen for godkjenning.');
    } finally {
      setBusy(false);
    }
  }, [paths, savedDraftId]);

  const sendListmonkDraft = useCallback(async () => {
    if (!draft) return;
    if (!workflowStatus || !publishingDraftApprovedForExternalSync(workflowStatus)) {
      setMessage('Utkastet må godkjennes i utkastkøen før Listmonk.');
      return;
    }
    if (!capabilities.newsletter.listmonkSyncAvailable) {
      setMessage('Listmonk API er ikke konfigurert i miljøet.');
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(paths.weeklyListmonk, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          name: draft.subject.slice(0, 200),
          subject: draft.subject,
          body: draft.html,
        }),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setMessage(json.error ?? 'Kunne ikke sende utkast til Listmonk.');
        return;
      }
      setMessage(json.message ?? 'Utkast opprettet i Listmonk (kun draft).');
    } finally {
      setBusy(false);
    }
  }, [capabilities.newsletter.listmonkSyncAvailable, draft, paths.weeklyListmonk, workflowStatus]);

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
            !draft ||
            !capabilities.newsletter.listmonkSyncAvailable ||
            !workflowStatus ||
            !publishingDraftApprovedForExternalSync(workflowStatus)
          }
          onClick={() => void sendListmonkDraft()}
        >
          Send utkast til Listmonk
        </Button>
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
              <div
                className="h-[min(70vh,36rem)] overflow-auto bg-white p-2 text-sm"
                dangerouslySetInnerHTML={{ __html: draft.html }}
              />
            </div>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Generer et utkast for å forhåndsvise malen.</p>
      )}
    </div>
  );
}