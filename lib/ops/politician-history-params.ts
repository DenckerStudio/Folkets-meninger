export const POLITICIAN_HISTORY_MAX_LIMIT = 50;
export const POLITICIAN_HISTORY_DEFAULT_LIMIT = 25;

export function parsePoliticianHistoryLimit(
  raw: string | null | undefined,
): { ok: true; limit: number } | { ok: false; error: string } {
  if (raw == null || raw === '') {
    return { ok: true, limit: POLITICIAN_HISTORY_DEFAULT_LIMIT };
  }
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1 || n > POLITICIAN_HISTORY_MAX_LIMIT) {
    return {
      ok: false,
      error: `limit må være mellom 1 og ${POLITICIAN_HISTORY_MAX_LIMIT}`,
    };
  }
  return { ok: true, limit: n };
}

export function normalizePoliticianHistoryTopicFilter(
  q: string | null | undefined,
  topic: string | null | undefined,
): string | null {
  const fromTopic = (topic ?? '').trim();
  if (fromTopic) return fromTopic;
  const fromQ = (q ?? '').trim();
  return fromQ || null;
}