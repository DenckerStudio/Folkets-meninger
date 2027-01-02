export type LinkVerifyResult =
  | { ok: true; status: number }
  | { ok: false; status: number | null; error: string };

export async function verifyUrlReturnsOk(
  url: string,
  fetchImpl: typeof fetch = fetch,
): Promise<LinkVerifyResult> {
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return { ok: false, status: null, error: 'Ugyldig URL.' };
  }
  try {
    const res = await fetchImpl(trimmed, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(12_000),
      headers: { 'User-Agent': 'FolketsMeninger-Hurtigspor/1.0' },
    });
    if (res.status >= 200 && res.status < 400) {
      return { ok: true, status: res.status };
    }
    return { ok: false, status: res.status, error: `HTTP ${res.status}` };
  } catch (error) {
    return {
      ok: false,
      status: null,
      error: error instanceof Error ? error.message : 'Nettverksfeil',
    };
  }
}

export async function verifyAllContentLinks(
  urls: string[],
  fetchImpl?: typeof fetch,
): Promise<{ ok: true } | { ok: false; url: string; error: string }> {
  for (const url of urls) {
    const result = await verifyUrlReturnsOk(url, fetchImpl);
    if (!result.ok) {
      return { ok: false, url, error: result.error };
    }
  }
  return { ok: true };
}