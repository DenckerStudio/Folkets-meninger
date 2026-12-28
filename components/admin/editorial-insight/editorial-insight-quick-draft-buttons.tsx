'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { FilePenLine, Loader2, Megaphone, Vote } from 'lucide-react';
import type { InsightQuickDraftChannel } from '@/lib/admin/editorial-insight/types';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type QuickDraftSourcePayload = Record<string, unknown>;

type EditorialInsightQuickDraftButtonsProps = {
  periodDays: number;
  source: QuickDraftSourcePayload;
  page?: QuickDraftSourcePayload;
  search?: QuickDraftSourcePayload;
  feedback?: QuickDraftSourcePayload;
  apiBase?: string;
  compact?: boolean;
};

const BUTTON_LABELS: Record<InsightQuickDraftChannel, string> = {
  blog: 'Lag bloggutkast',
  some: 'Lag SoMe-utkast',
  poll: 'Foreslå avstemning',
};

const BUTTON_ICONS: Record<InsightQuickDraftChannel, typeof FilePenLine> = {
  blog: FilePenLine,
  some: Megaphone,
  poll: Vote,
};

export function EditorialInsightQuickDraftButtons({
  periodDays,
  source,
  page,
  search,
  feedback,
  apiBase = '/api/admin/editorial-insight/quick-draft',
  compact = false,
}: EditorialInsightQuickDraftButtonsProps) {
  const [busy, setBusy] = useState<InsightQuickDraftChannel | null>(null);
  const [message, setMessage] = useState('');
  const [godkjenningUrl, setGodkjenningUrl] = useState<string | null>(null);
  const [error, setError] = useState('');

  const run = useCallback(
    async (channel: InsightQuickDraftChannel) => {
      setBusy(channel);
      setError('');
      setMessage('');
      setGodkjenningUrl(null);
      try {
        const body: Record<string, unknown> = {
          channel,
          periodDays,
          source,
        };
        if (page) body.page = page;
        if (search) body.search = search;
        if (feedback) body.feedback = feedback;

        const res = await fetch(apiBase, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const json = (await res.json()) as {
          ok?: boolean;
          message?: string;
          godkjenningUrl?: string;
          error?: string;
        };
        if (!res.ok) {
          setError(typeof json.error === 'string' ? json.error : 'Kunne ikke lagre utkast.');
          return;
        }
        setMessage(typeof json.message === 'string' ? json.message : 'Utkast lagret.');
        setGodkjenningUrl(typeof json.godkjenningUrl === 'string' ? json.godkjenningUrl : null);
      } catch {
        setError('Kunne ikke lagre utkast.');
      } finally {
        setBusy(null);
      }
    },
    [apiBase, feedback, page, periodDays, search, source],
  );

  return (
    <div className={cn('space-y-2', compact ? '' : 'sm:max-w-md')}>
      <div className={cn('flex flex-col gap-2', compact ? '' : 'sm:flex-row sm:flex-wrap')}>
        {(['blog', 'some', 'poll'] as const).map((channel) => {
          const Icon = BUTTON_ICONS[channel];
          const pending = busy === channel;
          return (
            <button
              key={channel}
              type="button"
              disabled={busy !== null}
              onClick={() => void run(channel)}
              className={cn(
                'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted',
                VURDER_FOCUS_RING,
                pending && 'opacity-80',
              )}
            >
              {pending ? (
                <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden />
              ) : (
                <Icon className="h-4 w-4 text-brand" aria-hidden />
              )}
              {BUTTON_LABELS[channel]}
            </button>
          );
        })}
      </div>
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-xs text-foreground" role="status">
          {message}{' '}
          {godkjenningUrl ? (
            <Link href={godkjenningUrl} className="font-medium text-brand hover:underline">
              Åpne utkastkø
            </Link>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}