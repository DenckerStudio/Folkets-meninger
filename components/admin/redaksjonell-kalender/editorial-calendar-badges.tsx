import {
  EDITORIAL_CHANNEL_BADGE_CLASS,
  EDITORIAL_CHANNEL_LABELS,
  EDITORIAL_STATUS_BADGE_CLASS,
  EDITORIAL_STATUS_LABELS,
} from '@/lib/admin/redaksjonell-kalender/constants';
import type {
  EditorialCalendarChannel,
  EditorialCalendarStatus,
} from '@/lib/admin/redaksjonell-kalender/types';
import { cn } from '@/lib/utils';

export function EditorialChannelBadge({ channel }: { channel: EditorialCalendarChannel }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium leading-tight',
        EDITORIAL_CHANNEL_BADGE_CLASS[channel],
      )}
    >
      {EDITORIAL_CHANNEL_LABELS[channel]}
    </span>
  );
}

export function EditorialStatusBadge({ status }: { status: EditorialCalendarStatus }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium leading-tight',
        EDITORIAL_STATUS_BADGE_CLASS[status],
      )}
    >
      {EDITORIAL_STATUS_LABELS[status]}
    </span>
  );
}