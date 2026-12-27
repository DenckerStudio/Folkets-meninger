'use client';

/* Brand SVG/PNG assets are served as-is; next/image does not improve these marks. */
/* eslint-disable @next/next/no-img-element */

import { cn } from '@/lib/utils';
import { brandPublicUrl, brandSvg } from '@/lib/brand/paths';

export type SiteLogoLayout = 'horizontal' | 'symbol';

type SiteLogoProps = {
  className?: string;
  /** `auto` follows light/dark theme; `light` / `dark` pin a variant (e.g. marketing pages on white). */
  appearance?: 'auto' | 'light' | 'dark';
  layout?: SiteLogoLayout;
};

function pathsFor(layout: SiteLogoLayout, appearance: 'light' | 'dark') {
  if (layout === 'symbol') {
    return appearance === 'light' ? brandSvg.symbolLight : brandSvg.symbolDark;
  }
  return appearance === 'light' ? brandSvg.horizontalLight : brandSvg.horizontalDark;
}

const defaultImgClass = (layout: SiteLogoLayout) =>
  layout === 'symbol'
    ? 'h-9 w-9 max-w-full shrink-0 object-contain'
    : 'h-9 w-auto max-w-full shrink-0 object-contain object-left';

function LogoImg({
  src,
  tone,
  layout,
  className,
}: {
  src: string;
  tone: 'light' | 'dark';
  layout: SiteLogoLayout;
  className: string;
}) {
  return (
    <img
      src={brandPublicUrl(src)}
      alt=""
      aria-hidden
      data-site-logo=""
      data-site-logo-tone={tone}
      data-site-logo-layout={layout}
      className={className}
    />
  );
}

export function SiteLogo({
  className,
  appearance = 'auto',
  layout = 'horizontal',
}: SiteLogoProps) {
  const imgClass = cn(defaultImgClass(layout), className);

  if (appearance === 'light' || appearance === 'dark') {
    const src = pathsFor(layout, appearance);
    return <LogoImg src={src} tone={appearance} layout={layout} className={imgClass} />;
  }

  const lightSrc = pathsFor(layout, 'light');
  const darkSrc = pathsFor(layout, 'dark');

  return (
    <>
      <span data-site-logo-visible="" className="dark:hidden">
        <LogoImg src={lightSrc} tone="light" layout={layout} className={imgClass} />
      </span>
      <span data-site-logo-visible="" className="hidden dark:inline-flex">
        <LogoImg src={darkSrc} tone="dark" layout={layout} className={imgClass} />
      </span>
    </>
  );
}