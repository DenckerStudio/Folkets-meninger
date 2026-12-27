import { ImageResponse } from 'next/og';
import { formatBlogDate } from '@/lib/blog/format';
import { blogCoverVariant, blogCoverVariantStyle } from '@/lib/blog/cover-variant';
import { blogHeroImageOgCandidateUrls, blogOgImageSource } from '@/lib/blog/og-image-source';
import { SITE_NAME } from '@/lib/seo/metadata';
import { loadOgFonts, OG_FONT_FAMILY } from '@/lib/seo/og-fonts';

export { blogOgImageSource } from '@/lib/blog/og-image-source';

export const BLOG_OG_SIZE = { width: 1200, height: 630 };
export const BLOG_OG_CONTENT_TYPE = 'image/png';

const OG_BODY_MIN_PX = 28;
const OG_TITLE_MAX_PX = 52;

function truncate(text: string, max: number): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= max) return normalized;
  return `${normalized.slice(0, max - 1).trimEnd()}…`;
}

function normalizeOgText(value: string | null | undefined, fallback: string): string {
  const normalized = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  return normalized || fallback;
}

function isSatoriRasterMime(mime: string): boolean {
  return mime === 'image/png' || mime === 'image/jpeg' || mime === 'image/jpg';
}

async function tryImportSharp(): Promise<typeof import('sharp') | null> {
  try {
    return await import('sharp');
  } catch {
    return null;
  }
}

async function normalizeHeroBytesForOg(
  bytes: Buffer,
  mime: string,
): Promise<{ body: Buffer; contentType: string } | null> {
  if (isSatoriRasterMime(mime)) {
    return { body: bytes, contentType: mime === 'image/jpg' ? 'image/jpeg' : mime };
  }

  const sharp = await tryImportSharp();
  if (!sharp) return null;

  const png = await sharp.default(bytes).resize(BLOG_OG_SIZE.width, BLOG_OG_SIZE.height, { fit: 'cover' }).png().toBuffer();
  return { body: png, contentType: 'image/png' };
}

async function fetchHeroOgBytes(url: string): Promise<{ body: Buffer; contentType: string } | null> {
  const res = await fetch(url, { next: { revalidate: 300 } });
  if (!res.ok) return null;

  const mime = (res.headers.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase() || 'image/jpeg';
  const bytes = Buffer.from(await res.arrayBuffer());

  if (mime === 'image/webp' || mime === 'image/avif' || !mime.startsWith('image/')) {
    return normalizeHeroBytesForOg(bytes, mime === 'image/webp' ? mime : 'image/webp');
  }

  return normalizeHeroBytesForOg(bytes, mime);
}

export async function renderBlogPostOgImageFromHero(
  heroImageUrl: string,
): Promise<Response | null> {
  const candidates = blogHeroImageOgCandidateUrls(heroImageUrl);
  for (const candidate of candidates) {
    const fetched = await fetchHeroOgBytes(candidate);
    if (!fetched) continue;
    return new Response(new Uint8Array(fetched.body), {
      headers: {
        'Content-Type': fetched.contentType,
        'Cache-Control': 'public, max-age=300',
      },
    });
  }
  return null;
}

export async function renderBlogCmsUnavailableOgImage() {
  return renderBlogPostOgImage(
    'Bloggen er midlertidig utilgjengelig',
    'Vi klarte ikke å hente artikkelen fra redaksjonssystemet akkurat nå.',
    '',
    null,
    null,
  );
}

export async function renderBlogPostOgImage(
  title: string,
  excerpt: string,
  slug: string,
  categoryName: string | null,
  publishedAt: string | null,
) {
  const variant = blogCoverVariant(slug);
  const variantStyle = blogCoverVariantStyle(variant);
  const category = normalizeOgText(categoryName, 'Blogg');
  const safeTitle = normalizeOgText(title, 'Blogginnlegg');
  const safeExcerpt = typeof excerpt === 'string' ? excerpt.replace(/\s+/g, ' ').trim() : '';
  const publishedLabel = formatBlogDate(publishedAt);
  const fonts = await loadOgFonts();

  const excerptColor =
    variant === 2 ? 'rgba(0, 32, 91, 0.72)' : variant === 1 ? '#f3d0d8' : '#c9d6f0';
  const footerColor = variant === 2 ? 'rgba(0, 32, 91, 0.72)' : variant === 1 ? '#f3b6c4' : '#f3b6c4';

  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: variantStyle.backgroundColor,
          padding: '72px',
          color: variantStyle.color,
          fontFamily: OG_FONT_FAMILY,
          boxSizing: 'border-box',
          ...(variantStyle.borderColor
            ? { border: `4px solid ${variantStyle.borderColor}` }
            : {}),
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div
            style={{
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              opacity: 0.9,
            }}
          >
            {truncate(category, 80)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 14,
                backgroundColor: variant === 1 ? '#00205b' : '#ba0c2f',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: OG_BODY_MIN_PX,
                fontWeight: 700,
                color: '#ffffff',
              }}
            >
              FM
            </div>
            <div style={{ fontSize: OG_BODY_MIN_PX, fontWeight: 700 }}>{SITE_NAME}</div>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {publishedLabel ? (
            <div style={{ fontSize: 24, fontWeight: 600, opacity: 0.85 }}>{publishedLabel}</div>
          ) : null}
          <div style={{ fontSize: OG_TITLE_MAX_PX, fontWeight: 700, lineHeight: 1.08 }}>
            {truncate(safeTitle, 120)}
          </div>
          {safeExcerpt ? (
            <div style={{ fontSize: OG_BODY_MIN_PX, lineHeight: 1.35, color: excerptColor, maxWidth: 980 }}>
              {truncate(safeExcerpt, 160)}
            </div>
          ) : null}
        </div>
        <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: footerColor }}>
          folkets-meninger.no/blogg
        </div>
      </div>
    ),
    { ...BLOG_OG_SIZE, fonts },
  );
}

export async function renderBlogPostOgImageForPost(input: {
  title: string;
  excerpt: string;
  slug: string;
  category_name: string | null;
  hero_image_url: string | null;
  published_at: string | null;
}): Promise<ImageResponse | Response> {
  const slug = normalizeOgText(input.slug, 'blogginnlegg');
  if (blogOgImageSource(input.hero_image_url) === 'hero' && input.hero_image_url) {
    const fromHero = await renderBlogPostOgImageFromHero(input.hero_image_url);
    if (fromHero) return fromHero;
  }
  return renderBlogPostOgImage(
    input.title,
    input.excerpt,
    slug,
    input.category_name,
    input.published_at,
  );
}