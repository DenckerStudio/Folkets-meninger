import type { EditorialCalendarChannel } from '@/lib/admin/redaksjonell-kalender/types';

export type ParsedEditorialCalendarItemId =
  | { channel: 'blogg'; postId: string }
  | { channel: 'some'; source: 'local_draft'; draftId: string }
  | { channel: 'some'; source: 'postiz'; postizId: string }
  | { channel: 'nyhetsbrev'; source: 'local_draft'; draftId: string }
  | { channel: 'nyhetsbrev'; source: 'listmonk'; campaignId: string };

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
      if (rest.startsWith('local:')) {
        const draftId = rest.slice('local:'.length).trim();
        return draftId ? { channel: 'some', source: 'local_draft', draftId } : null;
      }
      return { channel: 'some', source: 'postiz', postizId: rest };
    case 'nyhetsbrev':
      if (rest.startsWith('local:')) {
        const draftId = rest.slice('local:'.length).trim();
        return draftId ? { channel: 'nyhetsbrev', source: 'local_draft', draftId } : null;
      }
      return { channel: 'nyhetsbrev', source: 'listmonk', campaignId: rest };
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