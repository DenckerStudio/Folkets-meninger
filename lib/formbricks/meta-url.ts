'use client';

/** Strip query and fragment from URLs sent to Formbricks (no search terms in meta). */
export function sanitizeUrlForFormbricksMeta(raw?: string): string | undefined {
  if (!raw?.trim()) return undefined;
  try {
    const url = new URL(raw);
    url.search = '';
    url.hash = '';
    return url.toString();
  } catch {
    return undefined;
  }
}

export const FORMBRICKS_INLINE_FREE_TEXT_MAX_LENGTH = 500;

export function clampFormbricksInlineFreeText(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= FORMBRICKS_INLINE_FREE_TEXT_MAX_LENGTH) return trimmed;
  return trimmed.slice(0, FORMBRICKS_INLINE_FREE_TEXT_MAX_LENGTH);
}