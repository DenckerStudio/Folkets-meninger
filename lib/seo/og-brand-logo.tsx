import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { brandPng } from '@/lib/brand/paths';

const dataUrlCache = new Map<string, string>();

export async function loadBrandPublicPngDataUrl(publicPath: string): Promise<string> {
  const cached = dataUrlCache.get(publicPath);
  if (cached) return cached;

  const relative = publicPath.replace(/^\//, '');
  const filePath = path.join(process.cwd(), 'public', relative);
  const buffer = await readFile(filePath);
  const dataUrl = `data:image/png;base64,${buffer.toString('base64')}`;
  dataUrlCache.set(publicPath, dataUrl);
  return dataUrl;
}

export async function loadOgHorizontalLogoDataUrl(variant: 'light' | 'dark'): Promise<string> {
  const publicPath =
    variant === 'light' ? brandPng.horizontalLight1080 : brandPng.horizontalDark1080;
  return loadBrandPublicPngDataUrl(publicPath);
}

type OgHorizontalBrandLogoProps = {
  dataUrl: string;
  height?: number;
};

/** Branded horizontal logo for `next/og` ImageResponse cards (navy or light backgrounds). */
export function OgHorizontalBrandLogo({ dataUrl, height = 44 }: OgHorizontalBrandLogoProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Satori OG renderer
    <img
      src={dataUrl}
      height={height}
      alt=""
      style={{
        display: 'flex',
        objectFit: 'contain',
        objectPosition: 'left center',
      }}
    />
  );
}