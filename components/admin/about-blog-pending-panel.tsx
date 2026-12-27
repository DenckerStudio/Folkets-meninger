'use client';

import { useCallback, useEffect, useState } from 'react';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import { ExternalLink, Loader2 } from 'lucide-react';
import { AdminMobileGodkjennAvvisBar } from '@/components/admin/admin-mobile-godkjenn-avvis-bar';
import { buttonVariants } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { formatBlogDate } from '@/lib/blog/format';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type PendingDraft = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  is_milestone: boolean;
  review_state: string | null;
  updated_at: string | null;
  admin_url: string | null;
};

function parseDraft(raw: unknown): PendingDraft | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  if (typeof row.id !== 'string' || typeof row.slug !== 'string' || typeof row.title !== 'string') {
    return null;
  }
  const adminUrl = typeof row.admin_url === 'string' && /^https?:\/\//.test(row.admin_url) ? row.admin_url : null;
  const isMilestone = row.is_milestone === true;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: typeof row.excerpt === 'string' ? row.excerpt : '',
    is_milestone: isMilestone,
    review_state: typeof row.review_state === 'string' ? row.review_state : null,
    updated_at: typeof row.updated_at === 'string' ? row.updated_at : null,
    admin_url: adminUrl,
  };
}

type AboutBlogPendingPanelProps = {
  publicCategoryHref: string;
  apiBase?: string;
  /** Kun E2E: hopp over window.confirm ved publiser/forkast. */
  skipConfirm?: boolean;
};

export function AboutBlogPendingPanel({
  publicCategoryHref,
  apiBase = '/api/admin/blog/about-pending',
  skipConfirm = false,
}: AboutBlogPendingPanelProps) {
  const [drafts, setDrafts] = useState<PendingDraft[]>([]);
  const [focusedDraftId, setFocusedDraftId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [cmsConfigured, setCmsConfigured] = useState(true);
  const [lookupFailed, setLookupFailed] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [shareOnBluesky, setShareOnBluesky] = useState<Record<string, boolean>>({});
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(apiBase, { cache: 'no-store' });
      const body = (await res.json().catch(() => ({}))) as {
        drafts?: unknown;
        cms_configured?: boolean;
        cms_lookup_failed?: boolean;
        message?: string;
      };
      if (!res.ok) {
        setLookupFailed(true);
        setDrafts([]);
        setError(typeof body.message === 'string' ? body.message : 'Kunne ikke hente utkast.');
        return;
      }
      setCmsConfigured(body.cms_configured !== false);
      setLookupFailed(body.cms_lookup_failed === true);
      const parsed = (Array.isArray(body.drafts) ? body.drafts : [])
        .map(parseDraft)
        .filter((row): row is PendingDraft => row !== null);
      setDrafts(parsed);
      setFocusedDraftId((current) => {
        if (current && parsed.some((row) => row.id === current)) return current;
        return parsed[0]?.id ?? null;
      });
    } catch {
      setLookupFailed(true);
      setDrafts([]);
      setError('Kunne ikke hente utkast.');
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    setShareOnBluesky((current) => {
      const next = { ...current };
      for (const draft of drafts) {
        if (next[draft.id] === undefined) {
          next[draft.id] = !draft.is_milestone;
        }
      }
      return next;
    });
  }, [drafts]);

  const runAction = async (draft: PendingDraft, action: 'publish' | 'discard') => {
    const confirmMessage =
      action === 'publish'
        ? `Publisere «${draft.title}» på bloggen?`
        : `Forkaste utkastet «${draft.title}»? Det blir markert som avvist i CMS.`;
    if (!skipConfirm && !window.confirm(confirmMessage)) return;

    setPendingId(draft.id);
    setError('');
    setStatus('');
    try {
      const res = await fetch(apiBase, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: draft.id,
          action,
          ...(action === 'publish'
            ? { share_on_bluesky: shareOnBluesky[draft.id] ?? !draft.is_milestone }
            : {}),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { message?: string; ok?: boolean };
      if (!res.ok) {
        setError(typeof body.message === 'string' ? body.message : 'Handlingen feilet.');
        return;
      }
      setStatus(action === 'publish' ? 'Innlegget er publisert.' : 'Utkastet er forkastet.');
      setDrafts((current) => {
        const index = current.findIndex((row) => row.id === draft.id);
        const remaining = current.filter((row) => row.id !== draft.id);
        setFocusedDraftId((prev) => {
          if (prev !== draft.id) return prev;
          return remaining[index]?.id ?? remaining[index - 1]?.id ?? remaining[0]?.id ?? null;
        });
        return remaining;
      });
    } catch {
      setError('Handlingen feilet.');
    } finally {
      setPendingId(null);
    }
  };

  if (!cmsConfigured) return null;

  const focusedDraft = focusedDraftId
    ? drafts.find((row) => row.id === focusedDraftId) ?? null
    : null;
  const focusedBusy = focusedDraft ? pendingId === focusedDraft.id : false;

  return (
    <section
      className="space-y-3 rounded-xl border border-border bg-card p-4"
      aria-labelledby="about-blog-pending-heading"
      data-testid="admin-om-fm-review"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 id="about-blog-pending-heading" className="text-base font-semibold text-foreground">
            Utkast til godkjenning
          </h3>
          <p className="text-sm text-muted-foreground">
            Upubliserte innlegg i temaet «Om Folkets Meninger». Publiser når teksten er klar, eller
            forkast hvis den ikke skal ut.
          </p>
        </div>
        <PublicSiteLink
          href={publicCategoryHref}
          className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          Se temaet på bloggen
        </PublicSiteLink>
      </div>

      {lookupFailed ? (
        <div
          className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-950 dark:text-amber-100"
          role="alert"
        >
          <p className="min-w-0 flex-1">Kunne ikke hente utkast fra bloggen akkurat nå.</p>
          <button
            type="button"
            disabled={loading}
            onClick={() => void refresh()}
            className={cn(
              buttonVariants({ variant: 'outline' }),
              'min-h-11 shrink-0 border-amber-600/30 bg-background px-3',
            )}
          >
            Prøv igjen
          </button>
        </div>
      ) : null}

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {status ? (
        <p className="text-sm text-foreground" role="status">
          {status}
        </p>
      ) : null}

      {loading ? (
        <div className="space-y-2" aria-busy="true" aria-label="Laster utkast" role="status">
          <div className="h-11 animate-pulse rounded-lg bg-muted" />
          <div className="h-11 animate-pulse rounded-lg bg-muted" />
        </div>
      ) : null}

      {!loading && drafts.length > 0 ? (
        <ul className="divide-y divide-border">
          {drafts.map((draft) => {
            const busy = pendingId === draft.id;
            const isFocused = draft.id === focusedDraftId;
            return (
              <li
                key={draft.id}
                data-testid={isFocused ? 'admin-om-fm-focused' : undefined}
                className={cn(
                  'flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between',
                  isFocused && 'rounded-lg ring-2 ring-brand/25',
                )}
              >
                <button
                  type="button"
                  className={cn(
                    'min-w-0 flex-1 space-y-1 text-left md:pointer-events-none md:cursor-default',
                    VURDER_FOCUS_RING,
                  )}
                  onClick={() => setFocusedDraftId(draft.id)}
                >
                  <p className="text-sm font-semibold text-foreground [overflow-wrap:anywhere]">
                    {draft.title}
                  </p>
                  {draft.excerpt.trim() ? (
                    <p className="text-sm text-muted-foreground line-clamp-2">{draft.excerpt}</p>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    {draft.updated_at ? `Oppdatert ${formatBlogDate(draft.updated_at)}` : draft.slug}
                  </p>
                </button>
                <div className="hidden flex-col gap-3 sm:items-end md:flex">
                  <label
                    className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-foreground"
                    htmlFor={`share-bluesky-${draft.id}`}
                  >
                    <Checkbox
                      id={`share-bluesky-${draft.id}`}
                      checked={shareOnBluesky[draft.id] ?? !draft.is_milestone}
                      disabled={busy || pendingId !== null}
                      onCheckedChange={(checked) =>
                        setShareOnBluesky((current) => ({ ...current, [draft.id]: checked }))
                      }
                      aria-describedby={`share-bluesky-desc-${draft.id}`}
                    />
                    <span id={`share-bluesky-desc-${draft.id}`}>Del på Bluesky</span>
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
                  <button
                    type="button"
                    disabled={busy || pendingId !== null}
                    onClick={() => void runAction(draft, 'publish')}
                    className={cn(buttonVariants({ variant: 'default' }), 'min-h-11 px-3')}
                  >
                    {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                    Publiser
                  </button>
                  <button
                    type="button"
                    disabled={busy || pendingId !== null}
                    onClick={() => void runAction(draft, 'discard')}
                    className={cn(buttonVariants({ variant: 'outline' }), 'min-h-11 px-3')}
                  >
                    Forkast
                  </button>
                  {draft.admin_url ? (
                    <a
                      href={draft.admin_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        buttonVariants({ variant: 'outline' }),
                        'min-h-11 gap-1.5 px-3',
                      )}
                    >
                      Payload
                      <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                    </a>
                  ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      {focusedDraft ? (
        <AdminMobileGodkjennAvvisBar
          disabled={focusedBusy || pendingId !== null}
          godkjennLabel="Publiser"
          avvisLabel="Forkast"
          onGodkjenn={() => void runAction(focusedDraft, 'publish')}
          onAvvis={() => void runAction(focusedDraft, 'discard')}
          extraActions={
            <>
              <label
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm text-foreground"
                htmlFor={`share-bluesky-mobile-${focusedDraft.id}`}
              >
                <Checkbox
                  id={`share-bluesky-mobile-${focusedDraft.id}`}
                  checked={shareOnBluesky[focusedDraft.id] ?? !focusedDraft.is_milestone}
                  disabled={focusedBusy || pendingId !== null}
                  onCheckedChange={(checked) =>
                    setShareOnBluesky((current) => ({ ...current, [focusedDraft.id]: checked }))
                  }
                />
                <span>Del på Bluesky</span>
              </label>
              {focusedDraft.admin_url ? (
                <a
                  href={focusedDraft.admin_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    buttonVariants({ variant: 'outline' }),
                    'min-h-11 w-full justify-center gap-1.5',
                  )}
                >
                  Payload
                  <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                </a>
              ) : null}
            </>
          }
        />
      ) : null}
    </section>
  );
}