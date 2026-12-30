import type { NyhetsbrevDraftItem } from '@/lib/admin/nyhetsbrev/types';

export function nyhetsbrevItemsMissingRequiredLinks(items: NyhetsbrevDraftItem[]): string[] {
  return items
    .filter((item) => item.kind !== 'stats')
    .filter((item) => !item.url?.trim())
    .map((item) => item.id);
}