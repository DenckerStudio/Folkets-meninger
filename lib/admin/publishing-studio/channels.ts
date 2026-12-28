export const PUBLISHING_SOME_CHANNELS = ['x', 'bluesky', 'facebook', 'linkedin'] as const;

export type PublishingSomeChannel = (typeof PUBLISHING_SOME_CHANNELS)[number];

/** Kanaler som vises i forenklet Publiseringsstudio (X + Bluesky). */
export const PUBLISHING_STUDIO_UI_SOME_CHANNELS = ['x', 'bluesky'] as const;

export type PublishingStudioUiSomeChannel = (typeof PUBLISHING_STUDIO_UI_SOME_CHANNELS)[number];

export function isPublishingStudioUiSomeChannel(
  value: string,
): value is PublishingStudioUiSomeChannel {
  return (PUBLISHING_STUDIO_UI_SOME_CHANNELS as readonly string[]).includes(value);
}

export const SOME_CHANNEL_LABELS: Record<PublishingSomeChannel, string> = {
  x: 'X',
  bluesky: 'Bluesky',
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
};

/** Hard grenser brukt i studio (Facebook er praktisk grense for forhåndsvisning). */
export const SOME_CHANNEL_CHAR_LIMITS: Record<PublishingSomeChannel, number> = {
  x: 280,
  bluesky: 300,
  facebook: 500,
  linkedin: 3000,
};

/** X teller https-URL-er som 23 tegn uansett lengde. */
const X_URL_WEIGHT = 23;
const URL_IN_TEXT_RE = /https?:\/\/[^\s]+/gi;

export function isPublishingSomeChannel(value: string): value is PublishingSomeChannel {
  return (PUBLISHING_SOME_CHANNELS as readonly string[]).includes(value);
}

export function normalizeHashtags(raw: string[]): string[] {
  const out: string[] = [];
  for (const tag of raw) {
    const trimmed = tag.trim();
    if (!trimmed) continue;
    const normalized = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
    const safe = normalized.replace(/\s+/g, '');
    if (!safe) continue;
    if (!/^[0-9A-Za-z_\u00C0-\u024F\u1E00-\u1EFF]+$/.test(safe)) continue;
    const withHash = `#${safe}`;
    if (!out.includes(withHash)) out.push(withHash);
  }
  return out;
}

export function effectiveSomeTextLength(channel: PublishingSomeChannel, text: string): number {
  const base = text.trim();
  if (channel !== 'x') return base.length;
  let length = 0;
  let lastIndex = 0;
  for (const match of base.matchAll(URL_IN_TEXT_RE)) {
    const start = match.index ?? 0;
    length += base.slice(lastIndex, start).length;
    length += X_URL_WEIGHT;
    lastIndex = start + match[0].length;
  }
  length += base.slice(lastIndex).length;
  return length;
}

export function composeSomePostText(input: {
  body: string;
  linkUrl?: string | null;
  hashtags?: string[];
}): string {
  const parts: string[] = [];
  const body = input.body.trim();
  if (body) parts.push(body);
  const link = input.linkUrl?.trim();
  if (link) parts.push(link);
  const tags = normalizeHashtags(input.hashtags ?? []);
  if (tags.length > 0) parts.push(tags.join(' '));
  return parts.join('\n\n');
}

export type SomeLengthStatus = 'ok' | 'warn' | 'over';

export function someLengthStatus(
  channel: PublishingSomeChannel,
  composedText: string,
): { status: SomeLengthStatus; length: number; limit: number } {
  const limit = SOME_CHANNEL_CHAR_LIMITS[channel];
  const length = effectiveSomeTextLength(channel, composedText);
  if (length > limit) return { status: 'over', length, limit };
  if (length > Math.floor(limit * 0.9)) return { status: 'warn', length, limit };
  return { status: 'ok', length, limit };
}

const HASHTAG_RE = /(^|\s)(#[0-9A-Za-z_\u00C0-\u024F\u1E00-\u1EFF]+)/g;

export function extractHashtagsFromText(text: string): string[] {
  const tags: string[] = [];
  for (const match of text.matchAll(HASHTAG_RE)) {
    const tag = match[2];
    if (tag && !tags.includes(tag)) tags.push(tag);
  }
  return tags;
}

export type SomeLinkCheck = {
  ok: boolean;
  message: string;
};

export function checkSomeLinkUrl(url: string | null | undefined): SomeLinkCheck {
  const trimmed = url?.trim() ?? '';
  if (!trimmed) {
    return { ok: true, message: 'Ingen lenke lagt inn.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, message: 'Lenken må starte med http eller https.' };
    }
    if (parsed.protocol === 'http:') {
      return { ok: true, message: 'Lenken fungerer, men https anbefales for publisering.' };
    }
    return { ok: true, message: 'Lenken ser gyldig ut.' };
  } catch {
    return { ok: false, message: 'Lenken er ikke en gyldig URL.' };
  }
}

export type HashtagCheck = {
  ok: boolean;
  message: string;
  invalid: string[];
};

export function checkSomeHashtags(hashtags: string[]): HashtagCheck {
  const normalized = normalizeHashtags(hashtags);
  const invalid: string[] = [];
  for (const tag of hashtags) {
    const trimmed = tag.trim();
    if (!trimmed) continue;
    const candidate = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
    if (!normalized.includes(candidate.replace(/\s+/g, ''))) {
      invalid.push(trimmed);
    }
  }
  if (invalid.length > 0) {
    return {
      ok: false,
      message: 'Ett eller flere emneknagger er ugyldige (kun bokstaver, tall og understrek).',
      invalid,
    };
  }
  return { ok: true, message: 'Emneknaggene ser fine ut.', invalid: [] };
}