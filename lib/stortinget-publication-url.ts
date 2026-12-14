const PUBLIKASJON_ID_SEGMENT =
  /^(?:prop|prp|dok8|inns|refs|refe|refh|vedtak|meld|dok)-[a-z0-9][a-z0-9-]*$/i;

function normalizePublicationUrl(url: string): string {
  const trimmed = url.trim();
  return trimmed.startsWith('//') ? `https:${trimmed}` : trimmed;
}

/** Derive Stortinget `publikasjonid` from a publication page URL (hearing sak_publikasjon or lenke_url). */
export function exportIdFromPublicationUrl(url: string | null | undefined): string | null {
  if (!url?.trim()) return null;
  const normalized = normalizePublicationUrl(url);
  const publikasjonParam = normalized.match(/publikasjonid=([^&]+)/i)?.[1]?.trim();
  if (publikasjonParam) return publikasjonParam.toLowerCase();

  const path = normalized.split('?')[0]?.replace(/\/+$/, '') ?? '';
  const segments = path.split('/').filter(Boolean);
  for (let index = segments.length - 1; index >= 0; index -= 1) {
    const segment = segments[index]?.toLowerCase() ?? '';
    if (segment.length < 4) continue;
    if (PUBLIKASJON_ID_SEGMENT.test(segment)) return segment;
  }
  return null;
}

/**
 * Resolve which `publikasjonid` to fetch. Stortinget's sak JSON sometimes sets `eksport_id` to a
 * meeting hearing (`refh-…`) while `lenke_url` points at the Stortingsreferat (`refs-…`) for that sak.
 */
export function resolvePublicationExportId(args: {
  eksportId?: string | null;
  lenkeUrl?: string | null;
}): string | null {
  const fromApi = args.eksportId?.trim() || null;
  const fromUrl = exportIdFromPublicationUrl(args.lenkeUrl);
  if (!fromApi) return fromUrl;
  if (!fromUrl) return fromApi;
  if (fromApi.toLowerCase() === fromUrl.toLowerCase()) return fromApi;
  return fromUrl;
}
