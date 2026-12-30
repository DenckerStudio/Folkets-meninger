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

/** Kapper lengde uten å fjerne mellomrom mens brukeren skriver. */
export function limitFormbricksInlineFreeTextLength(value: string): string {
  if (value.length <= FORMBRICKS_INLINE_FREE_TEXT_MAX_LENGTH) return value;
  return value.slice(0, FORMBRICKS_INLINE_FREE_TEXT_MAX_LENGTH);
}

/** Kun ved innsending: trim og kap. */
export function prepareFormbricksInlineFreeTextForSubmit(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= FORMBRICKS_INLINE_FREE_TEXT_MAX_LENGTH) return trimmed;
  return trimmed.slice(0, FORMBRICKS_INLINE_FREE_TEXT_MAX_LENGTH);
}