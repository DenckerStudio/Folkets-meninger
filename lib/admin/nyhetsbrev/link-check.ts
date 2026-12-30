import { verifySomeLinkShowsArticle } from '@/lib/admin/publishing-studio/some-motor/link-verify';
import type { NyhetsbrevDraftItem } from '@/lib/admin/nyhetsbrev/types';

export type NyhetsbrevLinkCheckResult = {
  itemId: string;
  url: string;
  ok: boolean;
  detail?: string;
};

export async function verifyNyhetsbrevItemLinks(
  items: NyhetsbrevDraftItem[],
  options: { fetchImpl?: typeof fetch } = {},
): Promise<NyhetsbrevLinkCheckResult[]> {
  const out: NyhetsbrevLinkCheckResult[] = [];
  for (const item of items) {
    if (item.kind === 'stats' || !item.url.trim()) {
      out.push({ itemId: item.id, url: item.url, ok: true });
      continue;
    }
    const check = await verifySomeLinkShowsArticle(item.url, options);
    out.push({
      itemId: item.id,
      url: item.url,
      ok: check.ok,
      detail: check.detail,
    });
  }
  return out;
}

export function nyhetsbrevLinkChecksBlocking(
  checks: NyhetsbrevLinkCheckResult[],
): NyhetsbrevLinkCheckResult[] {
  return checks.filter((row) => !row.ok);
}