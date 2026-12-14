export const NEWSLETTER_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const NEWSLETTER_MAX_EMAIL_LENGTH = 254;

export function normalizeNewsletterEmail(raw: string): string {
  return raw.trim().toLowerCase().slice(0, NEWSLETTER_MAX_EMAIL_LENGTH);
}

export function isValidNewsletterEmail(email: string): boolean {
  return Boolean(email) && NEWSLETTER_EMAIL_RE.test(email);
}