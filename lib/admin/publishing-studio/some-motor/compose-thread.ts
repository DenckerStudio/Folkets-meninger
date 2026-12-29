import {
  composeSomePostText,
  effectiveSomeTextLength,
  normalizeHashtags,
  SOME_CHANNEL_CHAR_LIMITS,
  type PublishingSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import {
  firstCompleteSentencesUpTo,
  isPublishingReadySomeBody,
  splitSentences,
} from '@/lib/admin/publishing-studio/some-motor/text-complete';
import type { SomeThreadPart } from '@/lib/admin/publishing-studio/some-motor/quality-gates';

export type ComposeThreadInput = {
  channel: PublishingSomeChannel;
  /** Hele korpus eller sammensatt kildetekst. */
  corpus: string;
  /** Førstesats / ingress. */
  lead?: string;
  linkUrl?: string | null;
  hashtags?: string[];
};

function limitForPart(
  channel: PublishingSomeChannel,
  linkUrl: string | null,
  hashtags: string[],
  includeLinkAndTags: boolean,
): number {
  const limit = SOME_CHANNEL_CHAR_LIMITS[channel];
  if (!includeLinkAndTags) return limit - 8;
  const overhead = composeSomePostText({
    body: '',
    linkUrl,
    hashtags,
  }).trim();
  return Math.max(80, limit - effectiveSomeTextLength(channel, overhead) - 4);
}

function packSentences(sentences: string[], maxChars: number): string {
  let out = '';
  for (const sentence of sentences) {
    const piece = out ? `${out} ${sentence}` : sentence;
    if (piece.length > maxChars) break;
    if (!isPublishingReadySomeBody(sentence) && sentence.length > 40) continue;
    out = piece;
  }
  if (out && isPublishingReadySomeBody(out)) return out;
  const single = firstCompleteSentencesUpTo(sentences.join(' '), maxChars);
  return single;
}

/**
 * Bygger 2–3 tråddeler: hvem/hva, frist/status, motpart/utfall + lenke på siste del.
 */
export function composeSomeThreadParts(input: ComposeThreadInput): SomeThreadPart[] {
  const corpus = input.corpus.replace(/\s+/g, ' ').trim();
  const hashtags = normalizeHashtags(input.hashtags ?? ['FolketsMeninger']);
  const linkUrl = input.linkUrl?.trim() || null;
  const sentences = splitSentences(corpus);
  if (sentences.length === 0) {
    const lead = input.lead?.trim() ?? '';
    if (!lead) return [];
    return [{ partIndex: 0, bodyText: lead }];
  }

  const lead = (input.lead?.trim() || sentences[0] || '').trim();
  const rest = sentences.filter((s) => s.trim() !== lead);
  const maxLast = limitForPart(input.channel, linkUrl, hashtags, true);
  const maxMid = limitForPart(input.channel, null, [], false);

  const part1 = packSentences([lead, ...rest.slice(0, 2)], maxMid);
  const part2Source = rest.filter((s) => /\b(frist|behandling|komité|tilrår|innstilling|stemte)\b/i.test(s));
  const part2 = packSentences(
    part2Source.length > 0 ? part2Source : rest.slice(2, 5),
    maxMid,
  );
  const part3Source = rest.filter((s) => /\b(mindretall|motpart|kritikk|mener|støtter ikke)\b/i.test(s));
  const part3 = packSentences(part3Source.length > 0 ? part3Source : rest.slice(-3), maxLast);

  const parts: SomeThreadPart[] = [];
  if (part1) parts.push({ partIndex: 0, bodyText: part1 });
  if (part2 && part2 !== part1) parts.push({ partIndex: parts.length, bodyText: part2 });
  if (part3 && part3 !== part2 && part3 !== part1) {
    parts.push({ partIndex: parts.length, bodyText: part3 });
  }

  if (parts.length > 3) return parts.slice(0, 3);
  if (parts.length >= 2) return parts;

  const fallback = packSentences(sentences, maxLast);
  return fallback ? [{ partIndex: 0, bodyText: fallback }] : [];
}

export function threadPartsToPrimaryBody(parts: SomeThreadPart[]): string {
  return parts[0]?.bodyText.trim() ?? '';
}