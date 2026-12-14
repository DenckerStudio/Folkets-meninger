export type BlogOgImageSource = 'hero' | 'typographic';

export function blogOgImageSource(heroImageUrl: string | null | undefined): BlogOgImageSource {
  const trimmed = heroImageUrl?.trim();
  if (trimmed) return 'hero';
  return 'typographic';
}

/** Payload CMS resized filenames: try dedicated 1200×630 variant when listing uses card/hero widths. */
export function blogHeroImageOgCandidateUrls(heroImageUrl: string): string[] {
  const trimmed = heroImageUrl.trim();
  if (!trimmed) return [];

  const candidates = [trimmed];
  const ogSized = trimmed.replace(/-(?:800x\d+|1600x\d+)(?=\.[^./]+$)/i, '-1200x630');
  if (ogSized !== trimmed) candidates.push(ogSized);

  return candidates;
}