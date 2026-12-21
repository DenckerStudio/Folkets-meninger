const INDEX_UID = 'fm_tverrsok';

let loggedMissingMeilisearch = false;

export function meilisearchIndexUid(): string {
  return INDEX_UID;
}

export function getMeilisearchHost(): string | null {
  const raw = process.env.MEILISEARCH_HOST?.trim() || process.env.MEILI_HOST?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return raw.replace(/\/$/, '');
  } catch {
    return null;
  }
}

export function getMeilisearchApiKey(): string | null {
  const key =
    process.env.MEILISEARCH_API_KEY?.trim() ||
    process.env.MEILI_MASTER_KEY?.trim() ||
    process.env.MEILI_API_KEY?.trim();
  return key || null;
}

export function isMeilisearchConfigured(): boolean {
  return Boolean(getMeilisearchHost() && getMeilisearchApiKey());
}

export function logMissingMeilisearchOnce(): void {
  if (loggedMissingMeilisearch) return;
  loggedMissingMeilisearch = true;
  console.warn('[meilisearch] MEILISEARCH_HOST eller MEILISEARCH_API_KEY mangler – tverrsøk er av');
}