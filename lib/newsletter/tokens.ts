import { createHash, randomBytes } from 'node:crypto';

export const NEWSLETTER_CONFIRM_TTL_MS = 48 * 60 * 60 * 1000;

export function generateNewsletterToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashNewsletterToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function newsletterConfirmationExpiresAt(fromMs = Date.now()): Date {
  return new Date(fromMs + NEWSLETTER_CONFIRM_TTL_MS);
}

export function isNewsletterConfirmationExpired(
  expiresAt: string | Date | null | undefined,
  nowMs = Date.now(),
): boolean {
  if (!expiresAt) return true;
  const ms = typeof expiresAt === 'string' ? Date.parse(expiresAt) : expiresAt.getTime();
  if (!Number.isFinite(ms)) return true;
  return ms <= nowMs;
}