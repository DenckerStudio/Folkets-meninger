/** Escape `%` and `_` for PostgreSQL ILIKE (default escape `\`). */
export function escapePgIlikePattern(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_')
    .replace(/\*/g, '\\*');
}

export function normalizeInquiryEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Case-insensitive exact match; rejects ILIKE wildcard false positives. */
export function emailMatchesInquiry(candidateEmail: string, normalizedTarget: string): boolean {
  return normalizeInquiryEmail(candidateEmail) === normalizedTarget;
}