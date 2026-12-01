import { getCmsBaseUrl, getCmsEditorKey } from '@/lib/cms/payload-client';
import type { PayloadPost } from '@/lib/cms/types';

export const PAYLOAD_GET_INVALID_RESPONSE = 'CMS returnerte et ugyldig svar.';

export type PayloadGetPostResult =
  | { ok: true; doc: PayloadPost }
  | { ok: false; status: number; error: string; notFound?: boolean };

function parsePostBody(json: unknown): PayloadPost | null {
  if (!json || typeof json !== 'object') return null;
  const envelope = json as Record<string, unknown>;
  const candidate = envelope.doc ?? json;
  if (!candidate || typeof candidate !== 'object') return null;
  const post = candidate as Record<string, unknown>;
  const id = post.id;
  const slug = post.slug;
  if (id == null || typeof slug !== 'string' || !slug.trim()) return null;
  return candidate as PayloadPost;
}

export async function payloadGetPostById(
  id: string,
  options?: { draft?: boolean; apiKey?: string | null },
): Promise<PayloadGetPostResult> {
  const base = getCmsBaseUrl();
  const key = options?.apiKey ?? getCmsEditorKey();
  if (!base || !key) {
    return { ok: false, status: 503, error: 'Redigering i admin er ikke satt opp ennå. Bruk lenken til Payload.' };
  }

  const draftQuery = options?.draft ? '?draft=true' : '';
  const url = `${base}/api/posts/${encodeURIComponent(id)}${draftQuery}`;

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `users API-Key ${key}`,
      },
      cache: 'no-store',
    });

    if (res.status === 404) {
      return {
        ok: false,
        status: 404,
        error: 'Fant ikke bloggutkastet i Payload.',
        notFound: true,
      };
    }

    if (!res.ok) {
      return { ok: false, status: 502, error: `CMS returnerte HTTP ${res.status}` };
    }

    let json: unknown;
    try {
      json = await res.json();
    } catch {
      return { ok: false, status: 502, error: PAYLOAD_GET_INVALID_RESPONSE };
    }

    const doc = parsePostBody(json);
    if (!doc) {
      return { ok: false, status: 502, error: PAYLOAD_GET_INVALID_RESPONSE };
    }

    return { ok: true, doc };
  } catch (error) {
    console.error('[cms] get post failed', { id, error });
    return { ok: false, status: 502, error: 'Kunne ikke nå CMS' };
  }
}