'use client';

import type { ImageLoaderProps } from 'next/image';
import { buildPublicImgApiUrl } from '@/lib/imgproxy/public-url';

/** next/image loader — always hits /api/img (graceful passthrough when imgproxy is unset). */
export function imgproxyImageLoader({ src, width, quality }: ImageLoaderProps): string {
  if (src.startsWith('/')) return src;
  return buildPublicImgApiUrl({ url: src, w: width, q: quality });
}