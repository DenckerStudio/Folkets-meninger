import {
  createShlinkShortUrl,
  type ShlinkCreateResult,
} from '@/lib/admin/shlink/shlink-admin-client';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Sekvensielle Shlink-kall med enkel retry (ingen parallelle kall mot Shlink).
 */
export async function createShlinkShortUrlSequential(
  longUrl: string,
  options: { tags?: string[]; maxAttempts?: number } = {},
): Promise<ShlinkCreateResult> {
  const attempts = options.maxAttempts ?? 3;
  let last: ShlinkCreateResult = { ok: false, error: 'Ukjent feil', status: 500 };

  for (let i = 0; i < attempts; i += 1) {
    last = await createShlinkShortUrl({ longUrl, tags: options.tags });
    if (last.ok) return last;
    if (last.status === 400 || last.status === 503) break;
    if (i < attempts - 1) {
      await sleep(400 * (i + 1));
    }
  }

  return last;
}