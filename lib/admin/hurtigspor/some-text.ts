export function buildDualLinkSomeText(params: {
  title: string;
  primaryUrl: string;
  blogUrl: string;
}): string {
  return `${params.title.trim()}\n${params.primaryUrl}\n${params.blogUrl}`;
}

export function clampSomeText(text: string, max: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trimEnd()}…`;
}