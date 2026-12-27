import { buildSignedHeaders } from '@/lib/cms/hmac';
import { routes } from '@/lib/routes';

/** Samme HMAC-kontrakt som CMS → `POST /api/revalidate/blog` (eksisterende `REVALIDATE_SECRET`). */
export async function requestPublicHomeRevalidation(): Promise<
  { ok: true } | { ok: false; error: string; status: number }
> {
  const secret = process.env.REVALIDATE_SECRET?.trim();
  if (!secret) {
    return { ok: false, error: 'REVALIDATE_SECRET er ikke satt', status: 503 };
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? '').replace(
    /\/+$/,
    '',
  );
  if (!siteUrl) {
    return { ok: false, error: 'NEXT_PUBLIC_SITE_URL mangler', status: 503 };
  }

  const body = JSON.stringify({ paths: [routes.home] });
  const target = `${siteUrl}/api/revalidate/blog`;

  try {
    const res = await fetch(target, {
      method: 'POST',
      headers: buildSignedHeaders(body, secret),
      body,
      cache: 'no-store',
    });
    if (!res.ok) {
      let message = `Kunne ikke oppdatere forside (HTTP ${res.status})`;
      try {
        const json = (await res.json()) as { error?: string };
        if (typeof json.error === 'string' && json.error.trim()) {
          message = json.error;
        }
      } catch {
        // beholde generisk melding
      }
      return { ok: false, error: message, status: res.status >= 500 ? 502 : 400 };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Kunne ikke nå offentlig nettside for cache-oppdatering', status: 502 };
  }
}