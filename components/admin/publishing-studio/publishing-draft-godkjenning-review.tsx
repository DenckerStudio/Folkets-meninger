'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import { Loader2 } from 'lucide-react';
import type { EditorialQueueContentType } from '@/lib/admin/redaksjonspult/types';
import type { NewsletterDraftRow, SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import { SOME_CHANNEL_LABELS } from '@/lib/admin/publishing-studio/channels';
import { NewsletterEmailPreview } from '@/components/admin/publishing-studio/newsletter-email-preview';
import { WeeklyHtmlSandboxPreview } from '@/components/admin/publishing-studio/weekly-html-sandbox-preview';
import { RedaksjonspultFaktakvitteringPanel } from '@/components/admin/redaksjonspult-faktakvittering-panel';
import { SomeChannelPreviewCard } from '@/components/admin/publishing-studio/some-channel-preview';
import { parseEditorialFactReceipt } from '@/lib/admin/redaksjonspult/fact-receipt-display';
import {
  composeSomePostText,
  someLengthStatus,
} from '@/lib/admin/publishing-studio/channels';
import { Button } from '@/components/ui/button';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { publiseringsstudioWeeklyDraftHref } from '@/lib/admin/publishing-studio/navigation';
import { newsletterDraftIsWeeklySaved } from '@/lib/admin/publishing-studio/weekly-newsletter/from-newsletter-row';

type Props = {
  contentType: Extract<EditorialQueueContentType, 'some-utkast' | 'nyhetsbrev-utkast'>;
  contentId: string;
  onSaved: () => void;
  onQueueRefresh: () => void;
};

export function PublishingDraftGodkjenningReview({
  contentType,
  contentId,
  onSaved,
  onQueueRefresh,
}: Props) {
  const [someDraft, setSomeDraft] = useState<SomeDraftRow | null>(null);
  const [newsletterDraft, setNewsletterDraft] = useState<NewsletterDraftRow | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();

  const load = useCallback(() => {
    startTransition(async () => {
      setError('');
      setSomeDraft(null);
      setNewsletterDraft(null);
      const base =
        contentType === 'some-utkast'
          ? `/api/admin/publishing-studio/some-drafts/${encodeURIComponent(contentId)}`
          : `/api/admin/publishing-studio/newsletter-drafts/${encodeURIComponent(contentId)}`;
      const res = await fetch(base, { cache: 'no-store' });
      const json = (await res.json()) as {
        draft?: SomeDraftRow | NewsletterDraftRow;
        error?: string;
      };
      if (!res.ok || !json.draft) {
        setError(json.error ?? 'Kunne ikke laste utkastet.');
        return;
      }
      if (contentType === 'some-utkast') {
        setSomeDraft(json.draft as SomeDraftRow);
      } else {
        setNewsletterDraft(json.draft as NewsletterDraftRow);
      }
    });
  }, [contentId, contentType]);

  useEffect(() => {
    load();
  }, [load]);

  const patchStatus = (workflow_status: 'godkjent' | 'avvist') => {
    startTransition(async () => {
      setError('');
      setMessage('');
      const base =
        contentType === 'some-utkast'
          ? `/api/admin/publishing-studio/some-drafts/${encodeURIComponent(contentId)}`
          : `/api/admin/publishing-studio/newsletter-drafts/${encodeURIComponent(contentId)}`;
      const res = await fetch(base, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workflow_status }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? 'Kunne ikke oppdatere utkastet.');
        return;
      }
      setMessage(workflow_status === 'godkjent' ? 'Godkjent — klart for Postiz/Listmonk.' : 'Avvist.');
      onQueueRefresh();
      onSaved();
      load();
    });
  };

  if (pending && !someDraft && !newsletterDraft) {
    return (
      <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        Laster publiseringsutkast…
      </p>
    );
  }

  if (error) {
    return (
      <p className="text-sm text-destructive" role="alert">
        {error}
      </p>
    );
  }

  if (someDraft) {
    const composed = composeSomePostText({
      body: someDraft.bodyText,
      linkUrl: someDraft.linkUrl,
      hashtags: someDraft.hashtags,
    });
    const lengthInfo = someLengthStatus(someDraft.channel, composed);
    return (
      <div className="grid min-w-0 gap-4 lg:grid-cols-2 lg:items-start">
        <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <h2 className="text-lg font-semibold text-foreground">
            {SOME_CHANNEL_LABELS[someDraft.channel]} — SoMe
          </h2>
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">{someDraft.bodyText}</p>
          {someDraft.linkUrl ? (
            <p className="text-sm text-foreground">
              Lenke:{' '}
              <a href={someDraft.linkUrl} className="text-brand underline break-all">
                {someDraft.linkUrl}
              </a>
            </p>
          ) : null}
          <div className="border-t border-border pt-4">
            <h3 className="text-sm font-semibold text-foreground">Intern faktakvittering</h3>
            <RedaksjonspultFaktakvitteringPanel
              className="mt-2"
              parsed={
                someDraft.internalFactReceipt && Object.keys(someDraft.internalFactReceipt).length > 0
                  ? parseEditorialFactReceipt(JSON.stringify(someDraft.internalFactReceipt))
                  : parseEditorialFactReceipt(null)
              }
            />
          </div>
          {message ? (
            <p className="text-sm text-emerald-700 dark:text-emerald-400" role="status">
              {message}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            <Button
              type="button"
              className="min-h-11 flex-1"
              disabled={pending}
              onClick={() => patchStatus('godkjent')}
            >
              Godkjenn for Postiz
            </Button>
            <Button
              type="button"
              variant="outline"
              className={cn('min-h-11 flex-1 text-destructive', VURDER_FOCUS_RING)}
              disabled={pending}
              onClick={() => patchStatus('avvist')}
            >
              Avvis
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Godkjenning sender ikke innlegg automatisk — overføring til Postiz skjer manuelt i
            Publiseringsstudio etterpå.
          </p>
        </section>
        <SomeChannelPreviewCard
          channel={someDraft.channel}
          composedText={composed}
          lengthStatus={lengthInfo.status}
          length={lengthInfo.length}
          limit={lengthInfo.limit}
        />
      </div>
    );
  }

  if (newsletterDraft) {
    return (
      <div className="grid min-w-0 gap-4 lg:grid-cols-2 lg:items-start">
        <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <h2 className="text-lg font-semibold text-foreground">
            {newsletterDraft.subject.trim() || 'Nyhetsbrev-utkast'}
          </h2>
          {newsletterDraft.preheader ? (
            <p className="text-sm text-muted-foreground">{newsletterDraft.preheader}</p>
          ) : null}
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">{newsletterDraft.introText}</p>
          {newsletterDraft.weeklySources ? (
            <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">Kilder (ukentlig mal)</p>
              <p>Vindu: {newsletterDraft.weeklySources.windowLabel || '—'}</p>
              <p>
                Søk/hvorfor:{' '}
                {newsletterDraft.weeklySources.searchInsight?.whySource === 'ai'
                  ? 'lokal AI med tall'
                  : 'deterministisk'}
              </p>
            </div>
          ) : null}
          <div className="border-t border-border pt-4">
            <h3 className="text-sm font-semibold text-foreground">Intern faktakvittering</h3>
            <RedaksjonspultFaktakvitteringPanel
              className="mt-2"
              parsed={
                newsletterDraft.internalFactReceipt &&
                Object.keys(newsletterDraft.internalFactReceipt).length > 0
                  ? parseEditorialFactReceipt(JSON.stringify(newsletterDraft.internalFactReceipt))
                  : parseEditorialFactReceipt(null)
              }
            />
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {newsletterDraft.items.map((item) => (
              <li key={item.id}>
                {item.title}
                {item.url ? ` — ${item.url}` : ''}
              </li>
            ))}
          </ul>
          {message ? (
            <p className="text-sm text-emerald-700 dark:text-emerald-400" role="status">
              {message}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            <Button
              type="button"
              className="min-h-11 flex-1"
              disabled={pending}
              onClick={() => patchStatus('godkjent')}
            >
              Godkjenn for Listmonk
            </Button>
            <Button
              type="button"
              variant="outline"
              className={cn('min-h-11 flex-1 text-destructive', VURDER_FOCUS_RING)}
              disabled={pending}
              onClick={() => patchStatus('avvist')}
            >
              Avvis
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Listmonk får kun utkast med status draft etter manuell overføring — ingen auto-send.
          </p>
          {newsletterDraft.workflowStatus === 'godkjent' &&
          newsletterDraftIsWeeklySaved(newsletterDraft) ? (
            <Link
              href={publiseringsstudioWeeklyDraftHref(newsletterDraft.id)}
              className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline"
            >
              Åpne i Ukens nyhetsbrev (send til Listmonk)
            </Link>
          ) : null}
        </section>
        {newsletterDraft.bodyHtml.trim() ? (
          <WeeklyHtmlSandboxPreview
            html={newsletterDraft.bodyHtml}
            title="Nyhetsbrev HTML"
            className="h-[min(70vh,36rem)] w-full rounded-lg border border-border bg-white"
          />
        ) : (
          <NewsletterEmailPreview
            subject={newsletterDraft.subject}
            preheader={newsletterDraft.preheader}
            introText={newsletterDraft.introText}
            items={newsletterDraft.items}
            viewport="mobile"
          />
        )}
      </div>
    );
  }

  return null;
}