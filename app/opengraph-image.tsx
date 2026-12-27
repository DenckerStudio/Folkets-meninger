import { ImageResponse } from 'next/og';
import { HOMEPAGE_DOCUMENT_TITLE, HOMEPAGE_OG_HEADLINE } from '@/lib/landing/homepage-copy';
import { loadOgHorizontalLogoDataUrl, OgHorizontalBrandLogo } from '@/lib/seo/og-brand-logo';
import { loadOgFonts, OG_FONT_FAMILY } from '@/lib/seo/og-fonts';

export const alt = HOMEPAGE_DOCUMENT_TITLE;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpengraphImage() {
  const fonts = await loadOgFonts();
  const brandLogoSrc = await loadOgHorizontalLogoDataUrl('dark');

  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#00205b',
          padding: '80px',
          color: '#ffffff',
          fontFamily: OG_FONT_FAMILY,
        }}
      >
        <OgHorizontalBrandLogo dataUrl={brandLogoSrc} height={48} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05 }}>{HOMEPAGE_OG_HEADLINE}</div>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, color: '#f3b6c4' }}>
            Også mellom valgene.
          </div>
        </div>
        <div style={{ display: 'flex', fontSize: 30, color: '#c9d6f0' }}>folkets-meninger.no</div>
      </div>
    ),
  {
      ...size,
      fonts,
    },
  );
}