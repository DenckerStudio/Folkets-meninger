'use client';

import Link from 'next/link';
import { useCallback, useState } from 'react';
import { Check, ExternalLink, Loader2 } from 'lucide-react';
import type { BlogApprovalDraftSource } from '@/lib/admin/blog-approval-channel-draft-source';
import { blogPostCanonicalUrl } from '@/lib/blog/urls';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type Props = {
  draft: BlogApprovalDraftSource;
  channelDraftsApiPath: string;
  onDone: () => void;
  onQueueRefresh?: () => void;
};

type ChannelButtonState = 'idle' | 'pending' | 'done' | 'error';

export function BlogApprovalChannelDraftsPanel({
  draft,
  channelDraftsApiPath,
  onDone,
  onQueueRefresh,
}: Props) {
  const [someState, setSomeState] = useState<ChannelButtonState>('idle');
  const [shlinkState, setShlinkState] = useState<ChannelButtonState>('idle');
  const [newsletterState, setNewsletterState] = useState<ChannelButtonState>('idle');
  const [someMessage, setSomeMessage] = useState('');
  const [shlinkUrl, setShlinkUrl] = useState<string | null>(null);
  const [shlinkMessage, setShlinkMessage] = useState('');
  const [newsletterMessage, setNewsletterMessage] = useState('');
  const [error, setError] = useState('');

  const publicUrl = blogPostCanonicalUrl(draft.slug);

  const runAction = useCallback(
    async (action: 'some' | 'shlink' | 'newsletter') => {
      setError('');
      const setPending =
        action === 'some'
          ? setSomeState
          : action === 'shlink'
            ? setShlinkState
            : setNewsletterState;
      setPending('pending');

      try {
        const res = await fetch(channelDraftsApiPath, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action,
            postId: draft.id,
            slug: draft.slug,
            title: draft.title,
            excerpt: draft.excerpt,
            bodyMarkdown: draft.bodyMarkdown,
            factReceipt: draft.factReceipt,
          }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          error?: string;
          channels?: Array<{ message: string; created: boolean }>;
          shortUrl?: string;
          message?: string;
        };
        if (!res.ok) {
          setPending('error');
          setError(typeof json.error === 'string' ? json.error : 'Handlingen feilet.');
          return;
        }

        if (action === 'some') {
          const parts = (json.channels ?? []).map((row) => row.message);
          setSomeMessage(parts.join(' '));
          setSomeState('done');
        } else if (action === 'shlink') {
          if (typeof json.shortUrl === 'string') {
            setShlinkUrl(json.shortUrl);
            try {
              await navigator.clipboard.writeText(json.shortUrl);
            } catch {
              // clipboard optional
            }
          }
          setShlinkMessage(json.message ?? 'Kortlenke klar.');
          setShlinkState('done');
        } else {
          setNewsletterMessage(json.message ?? 'Nyhetsbrevutkast oppdatert.');
          setNewsletterState('done');
        }
        onQueueRefresh?.();
      } catch {
        setPending('error');
        setError('Nettverksfeil — prøv igjen.');
      }
    },
    [channelDraftsApiPath, draft, onQueueRefresh],
  );

  const actionButton = (
    label: string,
    testId: string,
    state: ChannelButtonState,
    onClick: () => void,
    doneLabel: string,
  ) => (
    <button
      type="button"
      data-testid={testId}
      disabled={state === 'pending' || state === 'done'}
      onClick={() => void onClick()}
      className={cn(
        'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium hover:bg-muted/40 disabled:opacity-60',
        VURDER_FOCUS_RING,
      )}
    >
      {state === 'pending' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
      {state === 'done' ? <Check className="h-4 w-4 text-emerald-700" aria-hidden /> : null}
      {state === 'done' ? doneLabel : label}
    </button>
  );

  return (
    <section
      className="space-y-4 rounded-2xl border border-border bg-card p-4"
      data-testid="blog-approval-channel-drafts"
    >
      <header className="space-y-1">
        <h2 className="text-lg font-semibold text-foreground">Valgfrie neste steg</h2>
        <p className="text-sm text-muted-foreground">
          Bloggutkastet er godkjent. Ingenting opprettes før du trykker på en knapp.
        </p>
      </header>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <ul className="space-y-3 text-sm text-muted-foreground">
        <li>
          <span className="font-medium text-foreground">Offentlig lenke: </span>
          <Link href={publicUrl} className="text-brand hover:underline" target="_blank" rel="noopener noreferrer">
            {publicUrl}
            <ExternalLink className="ml-1 inline h-3.5 w-3.5" aria-hidden />
          </Link>
        </li>
      </ul>

      <div className="space-y-3 border-t border-border pt-4">
        <div className="space-y-1">
          {actionButton(
            'Lag SoMe-utkast (X og Bluesky)',
            'blog-approval-channel-some',
            someState,
            () => runAction('some'),
            'SoMe-utkast klare',
          )}
          {someMessage ? (
            <p className="text-xs text-muted-foreground" role="status">
              {someMessage}
            </p>
          ) : null}
        </div>

        <div className="space-y-1">
          {actionButton(
            'Lag eller finn kortlenke',
            'blog-approval-channel-shlink',
            shlinkState,
            () => runAction('shlink'),
            shlinkUrl ? 'Kortlenke kopiert' : 'Kortlenke klar',
          )}
          {shlinkUrl ? (
            <p className="text-xs text-muted-foreground">
              <code className="break-all">{shlinkUrl}</code>
            </p>
          ) : null}
          {shlinkMessage ? (
            <p className="text-xs text-muted-foreground" role="status">
              {shlinkMessage}
            </p>
          ) : null}
        </div>

        <div className="space-y-1">
          {actionButton(
            'Legg til i nyhetsbrevutkast',
            'blog-approval-channel-newsletter',
            newsletterState,
            () => runAction('newsletter'),
            'Nyhetsbrev oppdatert',
          )}
          {newsletterMessage ? (
            <p className="text-xs text-muted-foreground" role="status">
              {newsletterMessage}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:flex-wrap">
        <button
          type="button"
          onClick={onDone}
          className={cn(
            'inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-brand-foreground hover:opacity-90',
            VURDER_FOCUS_RING,
          )}
          data-testid="blog-approval-channel-done"
        >
          Ferdig
        </button>
      </div>
    </section>
  );
}