import type { EditorialCalendarChannel } from '@/lib/admin/redaksjonell-kalender/types';

export type ParsedEditorialCalendarItemId =
  | { channel: 'blogg'; postId: string }
  | { channel: 'some'; draftId: string }
  | { channel: 'nyhetsbrev'; draftId: string };

export function parseEditorialCalendarItemId(
  id: string,
): ParsedEditorialCalendarItemId | null {
  const trimmed = id.trim();
  const idx = trimmed.indexOf(':');
  if (idx <= 0) return null;
  const prefix = trimmed.slice(0, idx);
  const rest = trimmed.slice(idx + 1).trim();
  if (!rest) return null;

  switch (prefix) {
    case 'blogg':
      return { channel: 'blogg', postId: rest };
    case 'some':
      return { channel: 'some', draftId: rest };
    case 'nyhetsbrev':
      return { channel: 'nyhetsbrev', draftId: rest };
    default:
      return null;
  }
}

export function formatEditorialCalendarItemId(
  channel: EditorialCalendarChannel,
  backendId: string,
): string {
  return `${channel}:${backendId}`;
}