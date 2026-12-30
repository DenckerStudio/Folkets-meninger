const SEARCH_FEEDBACK_LAST_KEY = 'fm-formbricks-search-feedback-last';
export const SEARCH_FEEDBACK_COOLDOWN_MS = 60 * 24 * 60 * 60 * 1000;

export function readSearchFeedbackLastSubmitted(
  storage: Pick<Storage, 'getItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): number | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(SEARCH_FEEDBACK_LAST_KEY);
    if (!raw) return null;
    const n = Number.parseInt(raw, 10);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export function writeSearchFeedbackLastSubmitted(
  now = Date.now(),
  storage: Pick<Storage, 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(SEARCH_FEEDBACK_LAST_KEY, String(now));
  } catch {
    // ignore
  }
}

export function isSearchFeedbackCooldownActive(
  now = Date.now(),
  storage: Pick<Storage, 'getItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): boolean {
  const last = readSearchFeedbackLastSubmitted(storage);
  if (last === null) return false;
  return now - last < SEARCH_FEEDBACK_COOLDOWN_MS;
}