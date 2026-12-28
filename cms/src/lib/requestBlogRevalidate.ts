import { buildSignedHeaders } from '@/lib/hmac';
import { fetchWithRetry } from '@/lib/fetchWithRetry';

export async function requestBlogRevalidateForSlug(slug: string): Promise<void> {
  const trimmed = slug.trim();
  if (!trimmed) return;

  const revalidateUrl = process.env.WEB_REVALIDATE_URL?.trim();
  const revalidateSecret = process.env.REVALIDATE_SECRET?.trim();
  if (!revalidateUrl || !revalidateSecret) return;

  const body = JSON.stringify({ slug: trimmed, tags: ['blog', `blog:${trimmed}`] });
  await fetchWithRetry(revalidateUrl, {
    method: 'POST',
    headers: buildSignedHeaders(body, revalidateSecret),
    body,
  });
}