'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  someCaseSuggestionDisplayTitle,
  type SomeCaseSuggestion,
} from '@/lib/admin/publishing-studio/case-suggestions';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import type { PublishingStudioUiSomeChannel } from '@/lib/admin/publishing-studio/channels';
import {
  PUBLISHING_STUDIO_UI_SOME_CHANNELS,
  SOME_CHANNEL_LABELS,
  composeSomePostText,
  someLengthStatus,
} from '@/lib/admin/publishing-studio/channels';
import { mirrorBodyTextFromThreadParts } from '@/lib/admin/publishing-studio/some-motor/thread-publish-sync';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  defaultOsloPublishScheduleLocalInput,
  osloLocalDateTimeToUtcDate,
} from '@/lib/format/oslo-datetime';
import { cn } from '@/lib/utils';

export type SomePublishModalProps = {
  open: boolean;
  suggestion: SomeCaseSuggestion | null;
  onClose: () => void;
  onPublished?: () => void;
};

type ThreadPart = { partIndex: number; bodyText: string };

function initialThreadParts(draft: SomeDraftRow): ThreadPart[] {
  if (draft.threadParts.length >= 2) {
    return [...draft.threadParts].sort((a, b) => a.partIndex - b.partIndex);
  }
  return [
    { partIndex: 0, bodyText: draft.threadParts[0]?.bodyText ?? draft.bodyText },
    { partIndex: 1, bodyText: draft.threadParts[1]?.bodyText ?? '' },
  ];
}

function defaultScheduleLocal(): string {
  return defaultOsloPublishScheduleLocalInput();
}

export function SomePublishModal({ open, suggestion, onClose, onPublished }: SomePublishModalProps) {
  const [channels, setChannels] = useState<Record<PublishingStudioUiSomeChannel, boolean>>({
    x: true,
    bluesky: true,
  });
  const [scheduleLocal, setScheduleLocal] = useState(defaultScheduleLocal);
  const [threadPreviews, setThreadPreviews] = useState<Record<string, ThreadPart[]>>({});
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [channelStatus, setChannelStatus] = useState<Record<string, string>>({});
  const [lastJobId, setLastJobId] = useState<string | null>(null);

  const draftsByChannel = useMemo(
    () => suggestion?.draftsByChannel ?? {},
    [suggestion?.draftsByChannel],
  );

  useEffect(() => {
    if (!open || !suggestion) return;
    setChannels({ x: Boolean(draftsByChannel.x), bluesky: Boolean(draftsByChannel.bluesky) });
    setScheduleLocal(defaultScheduleLocal());
    setError('');
    setStatus('');
    setChannelStatus({});
    const initial: Record<string, ThreadPart[]> = {};
    for (const ch of PUBLISHING_STUDIO_UI_SOME_CHANNELS) {
      const draft = draftsByChannel[ch];
      if (draft) initial[ch] = initialThreadParts(draft);
    }
    setThreadPreviews(initial);
  }, [open, suggestion, draftsByChannel]);

  const activeChannels = useMemo(
    () => PUBLISHING_STUDIO_UI_SOME_CHANNELS.filter((ch) => channels[ch]),
    [channels],
  );

  const updateThreadPart = useCallback((ch: string, index: number, bodyText: string) => {
    setThreadPreviews((prev) => {
      const parts = [...(prev[ch] ?? [])];
      const existing = parts[index];
      if (!existing) return prev;
      parts[index] = { ...existing, bodyText };
      return { ...prev, [ch]: parts };
    });
  }, []);

  const buildPreviewPayload = useCallback(
    (ch: PublishingStudioUiSomeChannel) => {
      const parts = threadPreviews[ch] ?? [];
      const thread_parts = parts.map((p) => ({ partIndex: p.partIndex, bodyText: p.bodyText }));
      const body_text = mirrorBodyTextFromThreadParts(thread_parts);
      return { body_text, thread_parts };
    },
    [threadPreviews],
  );

  const submit = useCallback(
    async (publishNow: boolean) => {
      if (!suggestion) return;
      setBusy(true);
      setError('');
      setStatus('');
      setChannelStatus({});
      try {
        const draft_ids: Record<string, string> = {};
        const previewPayload: Record<
          string,
          { body_text: string; thread_parts: Array<{ partIndex: number; bodyText: string }> }
        > = {};
        for (const ch of activeChannels) {
          const draft = draftsByChannel[ch];
          if (!draft) {
            setError(`Mangler utkast for ${SOME_CHANNEL_LABELS[ch]}.`);
            return;
          }
          draft_ids[ch] = draft.id;
          previewPayload[ch] = buildPreviewPayload(ch);
        }
        const idempotency_key = `case:${suggestion.caseKey}:${publishNow ? 'now' : scheduleLocal}:${activeChannels.join(',')}`;
        const scheduled_at = publishNow
          ? null
          : osloLocalDateTimeToUtcDate(scheduleLocal)?.toISOString() ?? null;

        const res = await fetch('/api/admin/publishing-studio/publish-jobs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            case_key: suggestion.caseKey,
            idempotency_key,
            channels: activeChannels,
            draft_ids,
            previews: previewPayload,
            publish_now: publishNow,
            scheduled_at,
          }),
        });
        const json = (await res.json()) as {
          ok?: boolean;
          duplicate?: boolean;
          error?: string;
          job?: { id: string };
          channels?: Array<{ channel: string; status: string; error?: string | null }>;
        };
        if (!res.ok) {
          setError(json.error ?? 'Publisering feilet.');
          return;
        }
        const perChannel: Record<string, string> = {};
        for (const row of json.channels ?? []) {
          perChannel[row.channel] = row.error
            ? `Feilet: ${row.error}`
            : row.status === 'scheduled'
              ? 'Planlagt'
              : 'Sendt til Postiz';
        }
        setChannelStatus(perChannel);
        setLastJobId(json.job?.id ?? null);
        setStatus(
          json.duplicate
            ? 'Forespørselen var allerede sendt (idempotent).'
            : publishNow
              ? 'Publiseringsforsøk fullført.'
              : 'Innlegg planlagt.',
        );
        onPublished?.();
      } finally {
        setBusy(false);
      }
    },
    [activeChannels, buildPreviewPayload, draftsByChannel, onPublished, scheduleLocal, suggestion],
  );

  const retryChannel = useCallback(
    async (ch: PublishingStudioUiSomeChannel) => {
      if (!suggestion || !lastJobId) return;
      setBusy(true);
      setError('');
      try {
        const draft = draftsByChannel[ch];
        if (!draft) return;
        const res = await fetch(
          `/api/admin/publishing-studio/publish-jobs/${encodeURIComponent(lastJobId)}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'retry',
              channel: ch,
              previews: { [ch]: buildPreviewPayload(ch) },
            }),
          },
        );
        const json = (await res.json()) as {
          ok?: boolean;
          error?: string;
          channels?: Array<{ channel: string; status: string; error?: string | null }>;
        };
        if (!res.ok) {
          setError(json.error ?? 'Nytt forsøk feilet.');
          return;
        }
        const perChannel: Record<string, string> = {};
        for (const row of json.channels ?? []) {
          perChannel[row.channel] = row.error
            ? `Feilet: ${row.error}`
            : row.status === 'scheduled'
              ? 'Planlagt'
              : 'Sendt til Postiz';
        }
        setChannelStatus((prev) => ({ ...prev, ...perChannel }));
        onPublished?.();
      } finally {
        setBusy(false);
      }
    },
    [buildPreviewPayload, draftsByChannel, lastJobId, onPublished, suggestion],
  );

  if (!open || !suggestion) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-background/80 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="some-publish-modal-title"
      data-testid="some-publish-modal"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-border bg-card shadow-lg">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border p-4">
          <div>
            <h2 id="some-publish-modal-title" className="text-lg font-semibold text-foreground">
              Publiser sak
            </h2>
            <p className="text-sm text-muted-foreground">{someCaseSuggestionDisplayTitle(suggestion)}</p>
          </div>
          <Button type="button" variant="ghost" className="min-h-11" onClick={onClose}>
            Lukk
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">

        {!suggestion.qualityOk ? (
          <p className="mt-3 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
            Kvalitetssperre: {suggestion.qualityReasons[0] ?? 'Utkastet må rettes før publisering.'}
          </p>
        ) : null}

        <fieldset className="mt-4 space-y-2">
          <legend className="text-sm font-medium text-foreground">Plattformer</legend>
          {PUBLISHING_STUDIO_UI_SOME_CHANNELS.map((ch) => (
            <label key={ch} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <Checkbox
                checked={channels[ch]}
                disabled={!draftsByChannel[ch]}
                onCheckedChange={(v) => setChannels((prev) => ({ ...prev, [ch]: v === true }))}
                data-testid={`publish-channel-${ch}`}
              />
              {SOME_CHANNEL_LABELS[ch]}
              {!draftsByChannel[ch] ? (
                <span className="text-muted-foreground"> (mangler utkast)</span>
              ) : null}
            </label>
          ))}
        </fieldset>

        <div className="mt-4 space-y-2">
          <label className="text-sm font-medium text-foreground" htmlFor="some-publish-schedule">
            Planlagt tid (Europe/Oslo)
          </label>
          <Input
            id="some-publish-schedule"
            type="datetime-local"
            className="min-h-11"
            value={scheduleLocal}
            onChange={(e) => setScheduleLocal(e.target.value)}
            data-testid="publish-schedule-input"
          />
        </div>

        <div className="mt-4 space-y-4">
          {activeChannels.map((ch) => {
            const draft = draftsByChannel[ch] as SomeDraftRow | undefined;
            const parts = threadPreviews[ch] ?? [];
            return (
              <div key={ch} className="space-y-2 rounded-lg border border-border p-3">
                <p className="text-sm font-medium">{SOME_CHANNEL_LABELS[ch]}</p>
                {parts.map((part, index) => {
                  const isLast = index === parts.length - 1;
                  const composed = composeSomePostText({
                    body: part.bodyText,
                    linkUrl: isLast ? (draft?.linkUrl ?? null) : null,
                    hashtags: isLast ? (draft?.hashtags ?? []) : [],
                  });
                  const len = someLengthStatus(ch, composed);
                  return (
                    <div key={part.partIndex} className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground">
                        Tråddel {index + 1}
                      </label>
                      <Textarea
                        className="min-h-[88px]"
                        value={part.bodyText}
                        onChange={(e) => updateThreadPart(ch, index, e.target.value)}
                        data-testid={
                          index === 0
                            ? `publish-preview-${ch}`
                            : `publish-preview-${ch}-part-${index}`
                        }
                      />
                      <p
                        className={cn(
                          'text-xs',
                          len.status === 'over' ? 'text-destructive' : 'text-muted-foreground',
                        )}
                        data-testid={
                          isLast
                            ? `publish-length-${ch}-last`
                            : `publish-length-${ch}-part-${index}`
                        }
                      >
                        {len.length}/{len.limit} tegn
                        {isLast ? ' (inkl. lenke og emneord på siste del)' : ''}
                      </p>
                    </div>
                  );
                })}
                {channelStatus[ch] ? (
                  <p className="text-sm text-muted-foreground" data-testid={`publish-status-${ch}`}>
                    {channelStatus[ch]}
                    {channelStatus[ch].startsWith('Feilet') ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="ml-2 min-h-11"
                        onClick={() => void retryChannel(ch)}
                        data-testid={`publish-retry-${ch}`}
                      >
                        Prøv igjen
                      </Button>
                    ) : null}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>

        </div>

        <div className="shrink-0 space-y-2 border-t border-border bg-card p-4">
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          {status ? (
            <p className="text-sm text-muted-foreground" role="status" data-testid="publish-modal-status">
              {status}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              className="min-h-11"
              disabled={busy || !suggestion.qualityOk || activeChannels.length === 0}
              onClick={() => void submit(true)}
              data-testid="publish-now-button"
            >
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Publiser nå
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="min-h-11"
              disabled={busy || !suggestion.qualityOk || activeChannels.length === 0}
              onClick={() => void submit(false)}
              data-testid="publish-schedule-button"
            >
              Planlegg
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}