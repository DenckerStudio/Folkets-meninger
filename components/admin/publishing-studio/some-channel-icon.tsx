import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import { SOME_CHANNEL_LABELS } from '@/lib/admin/publishing-studio/channels';
import { cn } from '@/lib/utils';

const CHANNEL_BADGE: Record<
  PublishingSomeChannel,
  { initials: string; className: string }
> = {
  x: {
    initials: 'X',
    className: 'bg-foreground text-background',
  },
  bluesky: {
    initials: 'BS',
    className: 'bg-sky-500/15 text-sky-800 dark:text-sky-200 ring-1 ring-sky-500/30',
  },
  facebook: {
    initials: 'f',
    className: 'bg-blue-600/15 text-blue-900 dark:text-blue-100 ring-1 ring-blue-600/25',
  },
  linkedin: {
    initials: 'in',
    className: 'bg-blue-900/15 text-blue-950 dark:text-blue-100 ring-1 ring-blue-900/30',
  },
};

type SomeChannelIconProps = {
  channel: PublishingSomeChannel;
  size?: 'sm' | 'md';
  className?: string;
};

export function SomeChannelIcon({ channel, size = 'sm', className }: SomeChannelIconProps) {
  const badge = CHANNEL_BADGE[channel];
  const sizeClass = size === 'md' ? 'size-9 text-xs' : 'size-7 text-[10px]';
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-lg font-semibold uppercase tracking-tight',
        sizeClass,
        badge.className,
        className,
      )}
      aria-hidden
      title={SOME_CHANNEL_LABELS[channel]}
    >
      {badge.initials}
    </span>
  );
}