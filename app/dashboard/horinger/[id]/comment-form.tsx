'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { useAuth } from '@/hooks/use-auth';
import { useStemmePlusActive } from '@/hooks/use-stemme-plus-active';
import { routes } from '@/lib/routes';
import { loginWithNext } from '@/lib/safe-redirect';
import {
  applyHearingInnspillDraftToBody,
  hearingInnspillDraftNeedsConfirm,
} from '@/lib/hearing-innspill/apply-draft';
import { PdfDownloadButton } from '@/components/pdf/pdf-download-button';
import { userHasPublicIdentity } from '@/lib/identity/public-identity';
import { isUserLlmAssistEnabledPublic } from '@/lib/product/flags';

export default function HearingCommentForm({
  stortingetHearingId,
  initialFollowing = false,
  deadlineAlertsEnabled = false,
}: {
  stortingetHearingId: string;
  initialFollowing?: boolean;
  deadlineAlertsEnabled?: boolean;
}) {
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [followError, setFollowError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState('');
  const [sources, setSources] = useState<string[]>([]);
  const [following, setFollowing] = useState(initialFollowing);
  const [followBusy, setFollowBusy] = useState(false);
  const { user } = useAuth();
  const stemmePlus = useStemmePlusActive();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() || submitting) return;
    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/hearings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stortinget_hearing_id: stortingetHearingId,
          body: body.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || 'Kunne ikke publisere innspillet. Prøv igjen.');
        return;
      }

      setBody('');
      setSources([]);
      router.refresh();
    } catch {
      setError('Kunne ikke publisere innspillet. Prøv igjen.');
    } finally {
      setSubmitting(false);
    }
  };

  const generateDraft = async () => {
    if (draftLoading) return;
    setDraftLoading(true);
    setDraftError('');
    try {
      const res = await fetch(`/api/horinger/${encodeURIComponent(stortingetHearingId)}/utkast`, {
        method: 'POST',
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        draft?: string;
        sources?: string[];
      };
      if (!res.ok) {
        setDraftError(data.error || 'Kunne ikke lage utkast');
        setSources([]);
        return;
      }
      if (typeof data.draft === 'string' && data.draft.trim()) {
        const draftText = data.draft.trim();
        if (hearingInnspillDraftNeedsConfirm(body)) {
          const replace = window.confirm('Erstatte teksten du har skrevet?');
          setBody(applyHearingInnspillDraftToBody(body, draftText, replace ? 'replace' : 'append'));
        } else {
          setBody(draftText);
        }
      }
      setSources(Array.isArray(data.sources) ? data.sources.filter(Boolean) : []);
    } catch {
      setDraftError('Kunne ikke lage utkast. Prøv igjen.');
      setSources([]);
    } finally {
      setDraftLoading(false);
    }
  };

  const toggleFollow = async () => {
    if (!user || followBusy) return;
    setFollowBusy(true);
    setFollowError('');
    try {
      const next = !following;
      const res = await fetch(`/api/horinger/${encodeURIComponent(stortingetHearingId)}/interest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ follow: next }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; following?: boolean };
      if (!res.ok) {
        setFollowError(data.error || 'Kunne ikke oppdatere følging');
        return;
      }
      setFollowing(Boolean(data.following));
    } catch {
      setFollowError('Kunne ikke oppdatere følging');
    } finally {
      setFollowBusy(false);
    }
  };

  if (!user) {
    return (
      <SurfaceCard padded={false} className="flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center">
        <div>
          <p className="font-semibold text-foreground">Del et innspill</p>
          <p className="mt-1 text-sm text-muted-foreground">Logg inn for å publisere på Folkets Meninger.</p>
        </div>
        <Link
          href={loginWithNext(routes.horing(stortingetHearingId))}
          className="inline-flex min-h-11 w-full shrink-0 items-center justify-center rounded-xl bg-brand px-4 text-sm font-medium text-brand-foreground hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:w-auto"
        >
          Logg inn
        </Link>
      </SurfaceCard>
    );
  }

  const canDraft = isUserLlmAssistEnabledPublic() && stemmePlus === 'active';
  const stemmePlusPending = stemmePlus === 'pending';
  const draftButtonDisabled = stemmePlusPending || !canDraft || draftLoading;

  const liveStatus = (() => {
    if (stemmePlusPending) return 'Sjekker Stemme+ …';
    if (draftLoading) return 'Lager utkast …';
    if (followBusy) return following ? 'Avslutter følging av frist …' : 'Følger frist …';
    if (submitting) return 'Publiserer innspill …';
    return '';
  })();

  return (
    <SurfaceCard padded={false} className="p-4 sm:p-5">
    <form onSubmit={handleSubmit} className="space-y-3">
      <h3 className="font-semibold text-foreground">Skriv et innspill</h3>
      <p className="sr-only" aria-live="polite">
        {liveStatus}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {deadlineAlertsEnabled ? (
          <button
            type="button"
            onClick={() => void toggleFollow()}
            disabled={followBusy}
            aria-pressed={following}
            aria-busy={followBusy}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:w-auto"
          >
            {followBusy ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2 shrink-0" aria-hidden />
            ) : null}
            {following ? 'Slutt å følge frist' : 'Følg frist'}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => void generateDraft()}
          disabled={draftButtonDisabled}
          aria-busy={draftLoading || stemmePlusPending}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:w-auto"
        >
          {draftLoading || stemmePlusPending ? (
            <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden />
          ) : null}
          {stemmePlusPending ? 'Sjekker Stemme+ …' : 'Lag utkast'}
        </button>
        {stemmePlus === 'inactive' ? (
          <Link
            href={`${routes.minSide}/stemme-plus`}
            className="inline-flex min-h-11 w-full items-center rounded-lg px-3 text-sm text-muted-foreground hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:w-auto"
          >
            Utkast krever Stemme+ og egen modellnøkkel
          </Link>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">
        Les gjennom før du publiserer. Innspillet er offentlig med ditt navn og sendes ikke til Stortinget.
      </p>
      {draftError ? (
        <p className="text-sm text-destructive" role="alert">
          {draftError}
        </p>
      ) : null}
      {followError ? (
        <p className="text-sm text-destructive" role="alert">
          {followError}
        </p>
      ) : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <label className="sr-only" htmlFor="hearing-comment-body">Innspillet ditt</label>
      <textarea
        id="hearing-comment-body"
        rows={4}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        className="w-full rounded-lg border border-border bg-background p-3 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        placeholder="Skriv innspillet ditt…"
        required
      />
      {sources.length > 0 ? (
        <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
          <p className="font-medium text-foreground mb-1">Kilder i høringsdokumenter</p>
          <ul className="list-disc pl-4 space-y-0.5">
            {sources.map((title) => (
              <li key={title}>{title}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-brand px-5 text-sm font-medium text-brand-foreground hover:bg-brand/90 disabled:opacity-50 sm:w-auto"
        >
          {submitting ? 'Publiserer…' : 'Publiser innspill'}
        </button>
        <PdfDownloadButton
          disabled={!body.trim()}
          onDownload={async () =>
            fetch('/api/pdf/horing-utkast', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                hearing_id: stortingetHearingId,
                body: body.trim(),
                include_sender: user
                  ? userHasPublicIdentity(
                      user.user_metadata as { first_name?: string; last_name?: string },
                    )
                  : false,
              }),
            })
          }
        />
      </div>
    </form>
    </SurfaceCard>
  );
}