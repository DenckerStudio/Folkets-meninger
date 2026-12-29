import {
  composeSomePostText,
  effectiveSomeTextLength,
  normalizeHashtags,
  SOME_CHANNEL_CHAR_LIMITS,
  type PublishingSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import { draftIndicatesDecidedCase, postTextUsesPresentProposalAboutDecidedCase } from '@/lib/admin/publishing-studio/some-motor/case-decided';
import type { SomeThreadPart } from '@/lib/admin/publishing-studio/some-motor/quality-gates';
import {
  isSentenceUsableForThread,
  stripMarkdownNoiseForThread,
} from '@/lib/admin/publishing-studio/some-motor/thread-sentence-filter';
import {
  firstCompleteSentencesUpTo,
  isPublishingReadySomeBody,
  splitSentences,
} from '@/lib/admin/publishing-studio/some-motor/text-complete';

export type ComposeThreadInput = {
  channel: PublishingSomeChannel;
  corpus: string;
  lead?: string;
  linkUrl?: string | null;
  hashtags?: string[];
  generationFingerprint?: string | null;
  internalFactReceipt?: Record<string, unknown>;
};

export type ComposeThreadResult =
  | { ok: true; parts: SomeThreadPart[]; flagReason?: null }
  | { ok: false; parts: SomeThreadPart[]; flagReason: string };

const PROPOSER_SENTENCE_RE =
  /\b(MDG|FrP|Høyre|SV|Rødt|Sp|Arbeiderpartiet|regjeringen|komitéen|representantforslag|Stortinget)\b/i;
const DATE_SENTENCE_RE =
  /\b(\d{1,2}\.\s*(?:januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)\s+\d{4}|\d{4}-\d{2}-\d{2})\b/i;
const COUNTERPART_RE = /\b(mindretall|motpart|tilrår ikke|kritiser|mener at|støtter ikke|vedtok ikke|ikke vedtatt)\b/i;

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

function packUsableSentences(
  channel: PublishingSomeChannel,
  sentences: string[],
  maxChars: number,
): string {
  let out = '';
  for (const sentence of sentences) {
    if (!isSentenceUsableForThread(sentence)) continue;
    const piece = out ? `${out} ${sentence}` : sentence;
    if (piece.length > maxChars) break;
    out = piece;
  }
  if (out && isPublishingReadySomeBody(out)) return out;
  const raw = sentences.filter((s) => isSentenceUsableForThread(s));
  return firstCompleteSentencesUpTo(raw.join(' '), maxChars);
}

function pickSentencesMatching(sentences: string[], re: RegExp): string[] {
  return sentences.filter((s) => re.test(s) && isSentenceUsableForThread(s));
}

function sentenceKeys(text: string): Set<string> {
  return new Set(
    splitSentences(text)
      .map((s) => s.replace(/\s+/g, ' ').trim().toLowerCase())
      .filter(Boolean),
  );
}

function excludeUsedSentences(sentences: string[], used: Set<string>): string[] {
  return sentences.filter((s) => {
    const key = s.replace(/\s+/g, ' ').trim().toLowerCase();
    return key.length > 0 && !used.has(key);
  });
}

function stripLeadingTitle(sentence: string, title?: string | null): string {
  const t = title?.replace(/\s+/g, ' ').trim();
  if (!t) return sentence;
  const s = sentence.replace(/\s+/g, ' ').trim();
  if (s.toLowerCase().startsWith(t.toLowerCase())) {
    return s.slice(t.length).replace(/^[:\s—-]+/, '').trim();
  }
  return s;
}

export function composeSomeThreadParts(
  input: ComposeThreadInput & { relatedTitle?: string | null },
): ComposeThreadResult {
  const cleaned = stripMarkdownNoiseForThread(input.corpus);
  const rawSentences = splitSentences(cleaned).filter((s) => isSentenceUsableForThread(s));
  const sentences = rawSentences
    .map((s) => stripLeadingTitle(s, input.relatedTitle))
    .filter((s) => isSentenceUsableForThread(s));
  const hashtags = normalizeHashtags(input.hashtags ?? ['FolketsMeninger']);
  const linkUrl = input.linkUrl?.trim() || null;
  const decided = draftIndicatesDecidedCase({
    generationFingerprint: input.generationFingerprint,
    internalFactReceipt: input.internalFactReceipt,
    bodyText: input.lead ?? cleaned,
    sourceCorpus: cleaned,
  });

  if (sentences.length === 0) {
    const lead = input.lead?.trim() ?? '';
    if (!lead || !isSentenceUsableForThread(lead)) {
      return { ok: false, parts: [], flagReason: 'Kilden har ikke nok fullstendige setninger til en tråd.' };
    }
    return { ok: true, parts: [{ partIndex: 0, bodyText: lead }] };
  }

  const lead = (input.lead?.trim() || pickSentencesMatching(sentences, PROPOSER_SENTENCE_RE)[0] || sentences[0] || '').trim();
  const rest = sentences.filter((s) => s.trim() !== lead);
  const maxLast = limitForPart(input.channel, linkUrl, hashtags, true);
  const maxMid = limitForPart(input.channel, null, [], false);

  const whoWhatPool =
    pickSentencesMatching([lead, ...rest], PROPOSER_SENTENCE_RE).length > 0
      ? pickSentencesMatching([lead, ...rest], PROPOSER_SENTENCE_RE)
      : [lead];
  let part1 = packUsableSentences(input.channel, whoWhatPool.slice(0, 2), maxMid);
  if (postTextUsesPresentProposalAboutDecidedCase(part1, decided)) {
    const outcome = pickSentencesMatching(rest, COUNTERPART_RE)[0] ?? pickSentencesMatching(rest, /\bvedtak\b/i)[0];
    if (outcome) part1 = packUsableSentences(input.channel, [outcome, ...whoWhatPool], maxMid);
  }

  const usedSoFar = sentenceKeys(part1);
  const restUnused = excludeUsedSentences(rest, usedSoFar);
  const datePool = pickSentencesMatching(restUnused, DATE_SENTENCE_RE);
  const statusPool = pickSentencesMatching(
    restUnused,
    /\b(frist|behandling|komité|tilrår|innstilling|stemme)\b/i,
  );
  const part2Source = datePool.length > 0 ? [...datePool, ...statusPool] : statusPool;
  const part2 =
    part2Source.length > 0 ? packUsableSentences(input.channel, part2Source, maxMid) : '';

  const counterpartPool = pickSentencesMatching(
    excludeUsedSentences(restUnused, sentenceKeys(part2)),
    COUNTERPART_RE,
  );
  const part3 =
    counterpartPool.length > 0
      ? packUsableSentences(input.channel, counterpartPool, maxLast)
      : decided
        ? packUsableSentences(
            input.channel,
            pickSentencesMatching(rest, /\b(ikke vedtatt|vedtok|utfall)\b/i),
            maxLast,
          )
        : '';

  const parts: SomeThreadPart[] = [];
  if (part1) parts.push({ partIndex: 0, bodyText: part1 });
  if (part2 && part2 !== part1) parts.push({ partIndex: parts.length, bodyText: part2 });
  if (part3 && part3 !== part2 && part3 !== part1) {
    parts.push({ partIndex: parts.length, bodyText: part3 });
  }

  const dedupeKeys = new Set<string>();
  const dedupedParts: SomeThreadPart[] = [];
  for (const part of parts.length > 3 ? parts.slice(0, 3) : parts) {
    const key = part.bodyText.replace(/\s+/g, ' ').trim().toLowerCase();
    if (dedupeKeys.has(key)) continue;
    dedupeKeys.add(key);
    dedupedParts.push({ partIndex: dedupedParts.length, bodyText: part.bodyText });
  }
  const finalParts = dedupedParts;
  if (finalParts.length < 2) {
    return {
      ok: false,
      parts: finalParts,
      flagReason: 'Kilden har ikke nok distinkt innhold til en tråd med minst to deler.',
    };
  }

  const hasWhoWhat = PROPOSER_SENTENCE_RE.test(finalParts[0]?.bodyText ?? '');
  const hasDateOrStatus =
    DATE_SENTENCE_RE.test(finalParts.map((p) => p.bodyText).join(' ')) ||
    /\b(frist|behandling|komité)\b/i.test(finalParts.map((p) => p.bodyText).join(' '));

  if (!hasWhoWhat || !hasDateOrStatus) {
    return {
      ok: false,
      parts: finalParts,
      flagReason: 'Tråden mangler tydelig hvem som foreslår hva eller dato/behandling.',
    };
  }

  return { ok: true, parts: finalParts };
}

/** Bakoverkompatibel API — kaster ikke; returnerer deler selv ved flagg. */
export function composeSomeThreadPartsLegacy(input: ComposeThreadInput): SomeThreadPart[] {
  const result = composeSomeThreadParts(input);
  return result.parts;
}

export function threadPartsToPrimaryBody(parts: SomeThreadPart[]): string {
  return parts[0]?.bodyText.trim() ?? '';
}