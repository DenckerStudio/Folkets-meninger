import { stortingetUrl } from '@/lib/stortinget-utils';

const MAX_OFFICIAL_RESPONSE_CHARS = 2_000_000;
const MAX_HEARINGS_PER_SESSION = 2_000;
const FETCH_TIMEOUT_MS = 6_000;

export function isOfficialSession(value: unknown): value is string {
  if (typeof value !== 'string' || !/^20\d{2}-20\d{2}$/.test(value)) return false;
  const [first, next] = value.split('-').map(Number);
  return next === first + 1;
}

async function readOfficialJson(url: string, signal: AbortSignal, fetcher: typeof fetch): Promise<unknown | null> {
  try {
    const response = await fetcher(url, {
      method: 'GET',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(FETCH_TIMEOUT_MS)]),
    });
    if (!response.ok) return null;
    const content = await response.text();
    if (content.length > MAX_OFFICIAL_RESPONSE_CHARS) return null;
    return JSON.parse(content) as unknown;
  } catch {
    return null;
  }
}

export async function readOfficialIssueForReview(
  issueId: string,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<unknown | null> {
  if (!/^[1-9]\d{0,11}$/.test(issueId)) return null;
  // Fixed public official host, exact ID only; qualification checks the returned identity and status.
  return readOfficialJson(stortingetUrl('/eksport/sak', { sakid: issueId, format: 'json' }), signal, fetcher);
}

export async function readOfficialHearingsForReview(
  session: string,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<unknown[] | null> {
  if (!isOfficialSession(session)) return null;
  const source = await readOfficialJson(stortingetUrl('/eksport/horinger', {
    sesjonid: session, format: 'json',
  }), signal, fetcher);
  if (!source || typeof source !== 'object' || !('horinger_liste' in source) ||
      !Array.isArray(source.horinger_liste) || source.horinger_liste.length > MAX_HEARINGS_PER_SESSION) return null;
  const ids = new Set<string>();
  for (const row of source.horinger_liste) {
    if (!row || typeof row !== 'object' || !('id' in row) ||
        !((typeof row.id === 'number' && Number.isSafeInteger(row.id)) || typeof row.id === 'string') ||
        !/^[1-9]\d{0,11}$/.test(String(row.id)) || ids.has(String(row.id))) return null;
    ids.add(String(row.id));
  }
  return source.horinger_liste;
}
