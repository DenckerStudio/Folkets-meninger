import { createHmac } from 'node:crypto';

/**
 * imgproxy URL signature — see https://docs.imgproxy.net/signing_the_url
 * HMAC-SHA256(key, salt + path) as URL-safe base64.
 */
export function signImgproxyPath(path: string, keyHex: string, saltHex: string): string {
  const key = Buffer.from(keyHex, 'hex');
  const salt = Buffer.from(saltHex, 'hex');
  const hmac = createHmac('sha256', key);
  hmac.update(salt);
  hmac.update(path);
  return hmac.digest('base64url');
}

export function buildSignedImgproxyUrl(
  baseUrl: string,
  path: string,
  keyHex: string,
  saltHex: string,
): string {
  const signature = signImgproxyPath(path, keyHex, saltHex);
  return `${baseUrl}/${signature}${path}`;
}