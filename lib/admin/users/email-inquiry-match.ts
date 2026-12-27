export function normalizeInquiryEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Verdier for eksakt PostgREST `email=eq.…` (unngår ilike der * → %). */
export function inquiryEmailLookupValues(email: string): string[] {
  const trimmed = email.trim();
  const normalized = normalizeInquiryEmail(trimmed);
  const values = new Set<string>();
  if (normalized) values.add(normalized);
  if (trimmed && trimmed !== normalized && trimmed.toLowerCase() === normalized) {
    values.add(trimmed);
  }
  return [...values];
}

/** Case-insensitive exact match; rejects ILIKE wildcard false positives. */
export function emailMatchesInquiry(candidateEmail: string, normalizedTarget: string): boolean {
  return normalizeInquiryEmail(candidateEmail) === normalizedTarget;
}