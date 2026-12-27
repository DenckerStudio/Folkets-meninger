/** Stable public paths for Stemme & dialog brand assets (version bump on visual identity changes). */
export const BRAND_ASSET_VERSION = '20261227';

/** Cache-busting query for static brand files in HTML/img src. */
export function brandPublicUrl(path: string): string {
  const base = path.startsWith('/') ? path : `/${path}`;
  return `${base}?v=${BRAND_ASSET_VERSION}`;
}

export const brandSvg = {
  horizontalLight: '/brand/svg/horizontal-light.svg',
  horizontalDark: '/brand/svg/horizontal-dark.svg',
  symbolLight: '/brand/svg/symbol-light.svg',
  symbolDark: '/brand/svg/symbol-dark.svg',
  favicon: '/brand/svg/favicon.svg',
} as const;

export const brandPng = {
  horizontalLight1080: '/brand/png/horizontal-light-1080w.png',
  horizontalDark1080: '/brand/png/horizontal-dark-1080w.png',
  symbolLight512: '/brand/png/symbol-light-512.png',
  symbolDark512: '/brand/png/symbol-dark-512.png',
  emailHeader: '/brand/png/horizontal-light-1080w.png',
} as const;

/** Schema.org Organization logo (square mark). */
export const ORGANIZATION_LOGO_PATH = brandPng.symbolLight512;