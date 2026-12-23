/** Bump when print layout or field selection changes (invalidates pdf-cache keys). */
export const PDF_TEMPLATE_VERSION = '2026-12-23-wave1';

export const PDF_CACHE_BUCKET = 'pdf-cache';

export const GOTENBERG_TIMEOUT_MS = 25_000;

export function isGotenbergConfigured(): boolean {
  return Boolean(process.env.GOTENBERG_URL?.trim());
}

export function getGotenbergBaseUrl(): string | null {
  const raw = process.env.GOTENBERG_URL?.trim();
  if (!raw) return null;
  return raw.replace(/\/+$/, '');
}

export const PDF_UNAVAILABLE_MESSAGE =
  'PDF-eksport er ikke tilgjengelig akkurat nå. Prøv igjen senere.';