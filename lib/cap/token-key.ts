import { createHash } from 'node:crypto';

export function capTokenKeyFromClientToken(token: string): string | null {
  const trimmed = token.trim();
  const sep = trimmed.indexOf(':');
  if (sep <= 0 || sep >= trimmed.length - 1) {
    return null;
  }
  const id = trimmed.slice(0, sep);
  const secret = trimmed.slice(sep + 1);
  if (!/^[0-9a-f]+$/i.test(id) || secret.length < 8) {
    return null;
  }
  const tokenHash = createHash('sha256').update(secret).digest('hex');
  return `${id}:${tokenHash}`;
}