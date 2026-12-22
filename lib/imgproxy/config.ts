export type ImgproxyConfig = {
  baseUrl: string;
  keyHex: string;
  saltHex: string;
};

export function getImgproxyConfig(): ImgproxyConfig | null {
  const baseUrl = process.env.IMGPROXY_INTERNAL_URL?.trim().replace(/\/+$/, '');
  const keyHex = process.env.IMGPROXY_KEY?.trim();
  const saltHex = process.env.IMGPROXY_SALT?.trim();
  if (!baseUrl || !keyHex || !saltHex) return null;
  return { baseUrl, keyHex, saltHex };
}

export function isImgproxyConfigured(): boolean {
  return getImgproxyConfig() !== null;
}

/** Upper bounds for resize requests through /api/img. */
export const IMGPROXY_MAX_DIMENSION = 2048;
export const IMGPROXY_DEFAULT_QUALITY = 82;
export const IMGPROXY_MAX_QUALITY = 92;