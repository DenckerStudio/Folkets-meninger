'use client';

import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Copy01Icon, LinkSquare02Icon, RssIcon, Tick02Icon } from '@hugeicons/core-free-icons';
import { SectionTabs } from '@/components/appens-fremtid/section-tabs';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  RSS_FEED_LABELS,
  buildFeedbinSubscribeUrl,
  buildFeedlySubscribeUrl,
  buildInoreaderSubscribeUrl,
  buildSlackFeedSubscribeCommand,
  rssFeedAbsoluteUrl,
  rssFeedProtocolUrl,
  type RssFeedId,
} from '@/lib/rss/feeds';
import { routes } from '@/lib/routes';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

const FEED_TABS = [
  { id: 'blogg' as const, label: RSS_FEED_LABELS.blogg },
  { id: 'saker' as const, label: RSS_FEED_LABELS.saker },
];

type IntegrationLink = {
  id: string;
  label: string;
  href: string;
  description?: string;
  external?: boolean;
};

function buildIntegrations(feedId: RssFeedId): IntegrationLink[] {
  const feedUrl = rssFeedAbsoluteUrl(feedId);
  return [
    {
      id: 'app',
      label: 'Åpne i RSS-app',
      href: rssFeedProtocolUrl(feedUrl),
      description: 'NetNewsWire, Reeder m.fl.',
    },
    {
      id: 'feedly',
      label: 'Feedly',
      href: buildFeedlySubscribeUrl(feedUrl),
      external: true,
    },
    {
      id: 'inoreader',
      label: 'Inoreader',
      href: buildInoreaderSubscribeUrl(feedUrl),
      external: true,
    },
    {
      id: 'feedbin',
      label: 'Feedbin',
      href: buildFeedbinSubscribeUrl(feedUrl),
      external: true,
    },
  ];
}

export type RssSubscribeModalProps = {
  open: boolean;
  onClose: () => void;
  defaultFeed: RssFeedId;
  /** Bumped when the trigger opens the dialog so form state resets without an effect. */
  openGeneration: number;
};

function RssSubscribeModalBody({ defaultFeed, onClose }: { defaultFeed: RssFeedId; onClose: () => void }) {
  const [feedId, setFeedId] = useState<RssFeedId>(defaultFeed);
  const [copiedFeed, setCopiedFeed] = useState(false);
  const [copiedSlack, setCopiedSlack] = useState(false);

  const feedUrl = useMemo(() => rssFeedAbsoluteUrl(feedId), [feedId]);
  const slackCommand = useMemo(() => buildSlackFeedSubscribeCommand(feedUrl), [feedUrl]);
  const integrations = useMemo(() => buildIntegrations(feedId), [feedId]);

  const copyText = useCallback(async (text: string, which: 'feed' | 'slack') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* fallback ignored — user can select manually */
    }
    if (which === 'feed') {
      setCopiedFeed(true);
      window.setTimeout(() => setCopiedFeed(false), 2000);
    } else {
      setCopiedSlack(true);
      window.setTimeout(() => setCopiedSlack(false), 2000);
    }
  }, []);

  return (
      <div className="space-y-6">
        <SectionTabs
          items={FEED_TABS}
          value={feedId}
          onChange={setFeedId}
          label="RSS-strøm"
        />

        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground" htmlFor="rss-feed-url">
            Feed-adresse
          </label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
            <Input
              id="rss-feed-url"
              readOnly
              value={feedUrl}
              className="min-h-11 font-mono text-xs sm:text-sm"
            />
            <button
              type="button"
              onClick={() => void copyText(feedUrl, 'feed')}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted',
                VURDER_FOCUS_RING,
              )}
            >
              <HugeiconsIcon icon={copiedFeed ? Tick02Icon : Copy01Icon} className="h-4 w-4" aria-hidden />
              {copiedFeed ? 'Kopiert!' : 'Kopier lenke'}
            </button>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-foreground">Legg til i …</h3>
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2" aria-label="RSS-integrasjoner">
            {integrations.map((item) => (
              <li key={item.id}>
                <a
                  href={item.href}
                  {...(item.external ? { target: '_blank', rel: 'noreferrer noopener' } : {})}
                  className={cn(
                    'flex min-h-11 flex-col justify-center rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-muted',
                    VURDER_FOCUS_RING,
                  )}
                >
                  <span className="inline-flex items-center gap-2">
                    <HugeiconsIcon icon={LinkSquare02Icon} className="h-4 w-4 text-muted-foreground" aria-hidden />
                    {item.label}
                  </span>
                  {item.description ? (
                    <span className="mt-0.5 text-xs font-normal text-muted-foreground">{item.description}</span>
                  ) : null}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-border bg-muted/40 px-4 py-3">
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Slack:</span> Lim inn{' '}
            <code className="rounded bg-background px-1 py-0.5 text-xs">/feed subscribe &lt;lenke&gt;</code> i en kanal
            du vil abonnere i.
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
            <code className="min-h-11 flex-1 overflow-x-auto rounded-lg border border-border bg-background px-3 py-2.5 font-mono text-xs text-foreground">
              {slackCommand}
            </code>
            <button
              type="button"
              onClick={() => void copyText(slackCommand, 'slack')}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted',
                VURDER_FOCUS_RING,
              )}
            >
              {copiedSlack ? 'Kopiert!' : 'Kopier Slack-kommando'}
            </button>
          </div>
        </div>

        <p className="text-center text-sm text-muted-foreground">
          Vil du heller få oppdateringer på e-post?{' '}
          <Link
            href={routes.newsletter}
            className="font-medium text-brand underline-offset-2 hover:underline"
            onClick={onClose}
          >
            Meld deg på nyhetsbrevet
          </Link>
        </p>
      </div>
  );
}

export function RssSubscribeModal({
  open,
  onClose,
  defaultFeed,
  openGeneration,
}: RssSubscribeModalProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Følg via RSS"
      description="Velg strøm, kopier feed-adressen eller åpne i en RSS-tjeneste du allerede bruker."
      size="lg"
    >
      <RssSubscribeModalBody key={openGeneration} defaultFeed={defaultFeed} onClose={onClose} />
    </Dialog>
  );
}

export function RssSubscribeModalTriggerIcon() {
  return <HugeiconsIcon icon={RssIcon} className="h-4 w-4" aria-hidden />;
}