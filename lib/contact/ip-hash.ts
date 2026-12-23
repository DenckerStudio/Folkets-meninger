import { createHash } from 'node:crypto';

export function hashContactClientIp(ip: string, secret: string | undefined): string | null {
  const trimmedSecret = secret?.trim();
  if (!trimmedSecret || !ip.trim()) {
    return null;
  }
  return createHash('sha256').update(`${trimmedSecret}|${ip.trim()}`).digest('hex');
}