const URL_IN_TEXT_RE = /https?:\/\/[^\s<>"')\]]+/gi;
const PREVIEW_HINT_RE = /preview|deploy|coolify|cursor\.com\/agent/i;

function normalizeUrlCandidate(raw: string): string | null {
  const trimmed = raw.replace(/[),.;]+$/, '').trim();
  if (!trimmed.startsWith('http')) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.href;
  } catch {
    return null;
  }
}

function pickPreviewUrl(urls: string[]): string | null {
  const unique = [...new Set(urls)];
  const hinted = unique.find((u) => PREVIEW_HINT_RE.test(u));
  if (hinted) return hinted;
  return unique[0] ?? null;
}

export function extractPreviewUrlFromText(text: string): string | null {
  const matches = text.match(URL_IN_TEXT_RE) ?? [];
  const normalized = matches
    .map((m) => normalizeUrlCandidate(m))
    .filter((u): u is string => Boolean(u));
  return pickPreviewUrl(normalized);
}

export function extractPreviewUrl(input: {
  commentBodies: string[];
  checkDetailsUrls: string[];
  checkOutputTexts: string[];
}): string | null {
  const candidates: string[] = [];
  for (const body of input.commentBodies) {
    const fromBody = extractPreviewUrlFromText(body);
    if (fromBody) candidates.push(fromBody);
  }
  for (const url of input.checkDetailsUrls) {
    const normalized = normalizeUrlCandidate(url);
    if (normalized) candidates.push(normalized);
  }
  for (const text of input.checkOutputTexts) {
    const fromText = extractPreviewUrlFromText(text);
    if (fromText) candidates.push(fromText);
  }
  return pickPreviewUrl(candidates);
}