import {
  IMGPROXY_DEFAULT_QUALITY,
  IMGPROXY_MAX_DIMENSION,
  IMGPROXY_MAX_QUALITY,
} from '@/lib/imgproxy/config';

export type ImgproxyResizeOptions = {
  width: number;
  height?: number;
  quality?: number;
  format?: 'webp' | 'avif' | 'auto';
};

function clampDimension(value: number): number {
  return Math.min(IMGPROXY_MAX_DIMENSION, Math.max(1, Math.round(value)));
}

function clampQuality(value: number | undefined): number {
  if (value == null || !Number.isFinite(value)) return IMGPROXY_DEFAULT_QUALITY;
  return Math.min(IMGPROXY_MAX_QUALITY, Math.max(40, Math.round(value)));
}

function encodeSourceUrl(sourceUrl: string): string {
  return Buffer.from(sourceUrl, 'utf8').toString('base64url');
}

export function buildImgproxyProcessingPath(
  sourceUrl: string,
  options: ImgproxyResizeOptions,
): string {
  const width = clampDimension(options.width);
  const height =
    options.height != null && options.height > 0
      ? clampDimension(options.height)
      : 0;
  const quality = clampQuality(options.quality);

  const parts: string[] = [`rs:fit:${width}:${height}`, `q:${quality}`];

  if (options.format === 'webp') {
    parts.push('f:webp');
  } else if (options.format === 'avif') {
    parts.push('f:avif');
  }

  const encoded = encodeSourceUrl(sourceUrl);
  return `/${parts.join('/')}/${encoded}`;
}

export function pickImgproxyFormatFromAccept(acceptHeader: string | null): 'webp' | 'avif' | 'auto' {
  const accept = (acceptHeader ?? '').toLowerCase();
  if (accept.includes('image/avif')) return 'avif';
  if (accept.includes('image/webp')) return 'webp';
  return 'auto';
}

export function parseImgproxyQueryDimensions(
  widthRaw: string | null,
  heightRaw: string | null,
  defaultWidth = 1200,
): { width: number; height?: number } {
  const width = widthRaw ? clampDimension(Number(widthRaw)) : clampDimension(defaultWidth);
  if (heightRaw) {
    const height = clampDimension(Number(heightRaw));
    return { width, height };
  }
  return { width };
}