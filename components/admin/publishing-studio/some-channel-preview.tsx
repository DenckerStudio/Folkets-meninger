import {
  SOME_CHANNEL_LABELS,
  type PublishingSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import { cn } from '@/lib/utils';

type Props = {
  channel: PublishingSomeChannel;
  displayName?: string;
  composedText: string;
  lengthStatus: 'ok' | 'warn' | 'over';
  length: number;
  limit: number;
};

function channelChrome(channel: PublishingSomeChannel): {
  cardClass: string;
  handle: string;
} {
  switch (channel) {
    case 'x':
      return { cardClass: 'border-border bg-card', handle: '@folketsmeninger' };
    case 'bluesky':
      return { cardClass: 'border-sky-500/30 bg-sky-500/5', handle: 'folkets-meninger.bsky.social' };
    case 'facebook':
      return { cardClass: 'border-blue-600/25 bg-blue-600/5', handle: 'Folkets Meninger' };
    case 'linkedin':
      return { cardClass: 'border-blue-800/30 bg-blue-900/5', handle: 'Folkets Meninger' };
    default: {
      const _exhaustive: never = channel;
      return _exhaustive;
    }
  }
}

export function SomeChannelPreviewCard({
  channel,
  displayName = 'Folkets Meninger',
  composedText,
  lengthStatus,
  length,
  limit,
}: Props) {
  const chrome = channelChrome(channel);
  const counterClass =
    lengthStatus === 'over'
      ? 'text-destructive'
      : lengthStatus === 'warn'
        ? 'text-amber-700 dark:text-amber-300'
        : 'text-muted-foreground';

  return (
    <article
      className={cn('rounded-xl border p-4 shadow-sm', chrome.cardClass)}
      aria-label={`Forhåndsvisning ${SOME_CHANNEL_LABELS[channel]}`}
    >
      <header className="flex items-center justify-between gap-2 text-sm">
        <div>
          <p className="font-semibold text-foreground">{displayName}</p>
          <p className="text-muted-foreground">{chrome.handle}</p>
        </div>
        <span className="rounded-full border border-border px-2 py-0.5 text-xs font-medium text-muted-foreground">
          {SOME_CHANNEL_LABELS[channel]}
        </span>
      </header>
      <p className="mt-4 whitespace-pre-wrap text-sm text-foreground">
        {composedText.trim() ? composedText : 'Skriv tekst for å se forhåndsvisning …'}
      </p>
      <footer className="mt-4 flex items-center justify-between text-xs">
        <span className="text-muted-foreground">Forhåndsvisning — ikke publisert</span>
        <span className={cn('font-mono tabular-nums', counterClass)}>
          {length}/{limit}
        </span>
      </footer>
    </article>
  );
}