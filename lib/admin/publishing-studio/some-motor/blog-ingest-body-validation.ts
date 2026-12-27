const INTERNAL_BODY_PATTERNS = [
  /^innsikt fra trafikk/i,
  /^innsikt fra søk/i,
  /^mange leser om .+ \(\d/i,
  /^flere søker etter/i,
  /folkets meninger trafikk/i,
] as const;

const TRUNCATED_END_RE = /…\s*$/;

export function rejectInternalOrLowQualityBlogSomeBody(body: string): string | null {
  const trimmed = body.replace(/\s+/g, ' ').trim();
  if (!trimmed) return 'Tom tekst.';
  if (TRUNCATED_END_RE.test(trimmed)) {
    return 'Teksten ser ut til å være avkortet midt i en setning.';
  }
  for (const pattern of INTERNAL_BODY_PATTERNS) {
    if (pattern.test(trimmed)) {
      return 'Teksten inneholder intern metatekst (trafikk/søk) og er ikke egnet som SoMe-utkast.';
    }
  }
  if (!/[.!?]$/.test(trimmed) && trimmed.length > 40) {
    return 'Teksten mangler avsluttende punktum — sannsynlig ufullstendig setning.';
  }
  return null;
}