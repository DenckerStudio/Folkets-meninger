import 'server-only';

import { getShlinkServerConfig } from '@/lib/admin/shlink/server-config';
import {
  shortenShareUrlWithConfig,
  type ShareShortenResult,
} from '@/lib/share/shlink-shorten-core';

export type { ShareShortenResult };

export async function shortenShareUrl(
  longUrl: string,
  extraTags: string[] = [],
): Promise<ShareShortenResult> {
  return shortenShareUrlWithConfig(longUrl, getShlinkServerConfig(), extraTags);
}