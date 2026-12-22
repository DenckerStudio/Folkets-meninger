import { IMGPROXY_DEFAULT_QUALITY } from '@/lib/imgproxy/config';

export type PublicImgQuery = {
  url: string;
  w?: number;
  h?: number;
  q?: number;
};

/** Same-origin image proxy URL for use in next/image loaders and plain img tags. */
export function buildPublicImgApiUrl({ url, w, h, q }: PublicImgQuery): string {
  const params = new URLSearchParams();
  params.set('url', url);
  if (w != null) params.set('w', String(Math.round(w)));
  if (h != null) params.set('h', String(Math.round(h)));
  params.set('q', String(q ?? IMGPROXY_DEFAULT_QUALITY));
  return `/api/img?${params.toString()}`;
}