const REDDIT_USERNAME_RE = /(?:^|[^\w/])u\/[A-Za-z0-9_-]{2,}/;
const AT_USERNAME_RE = /(?:^|[^\w])@[A-Za-z0-9_]{2,}/;

const QUOTE_PATTERN =
  /["'«""]([^"'«»""]{1,800})["'»""]/gu;

const LONG_QUOTE_WORD_LIMIT = 12;

export type DebateSummaryContentRejection = {
  field: string;
  reason: string;
};

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function findUsernameInDebateSummaryText(text: string): boolean {
  return REDDIT_USERNAME_RE.test(text) || AT_USERNAME_RE.test(text);
}

export function findLongVerbatimQuotesInDebateSummaryText(
  text: string,
  maxWords = LONG_QUOTE_WORD_LIMIT,
): boolean {
  for (const match of text.matchAll(QUOTE_PATTERN)) {
    const inner = match[1] ?? '';
    if (wordCount(inner) > maxWords) return true;
  }
  return false;
}

export function scanDebateSummaryTextField(
  field: string,
  text: string,
): DebateSummaryContentRejection | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (findUsernameInDebateSummaryText(trimmed)) {
    return {
      field,
      reason: 'Teksten kan ikke inneholde brukernavn (for eksempel u/… eller @…)',
    };
  }
  if (findLongVerbatimQuotesInDebateSummaryText(trimmed)) {
    return {
      field,
      reason: 'Teksten kan ikke inneholde lange ordrette sitater i anførselstegn',
    };
  }
  if (trimmed.toLowerCase().includes('reddit')) {
    return {
      field,
      reason: 'Teksten kan ikke nevne Reddit',
    };
  }
  return null;
}

export function collectDebateSummaryContentRejections(
  texts: ReadonlyArray<{ field: string; text: string }>,
): DebateSummaryContentRejection[] {
  const out: DebateSummaryContentRejection[] = [];
  for (const entry of texts) {
    const rejection = scanDebateSummaryTextField(entry.field, entry.text);
    if (rejection) out.push(rejection);
  }
  return out;
}