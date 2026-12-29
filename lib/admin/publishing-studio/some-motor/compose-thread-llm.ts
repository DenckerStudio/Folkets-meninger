import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import {
  type ComposeThreadInput,
  type ComposeThreadResult,
} from '@/lib/admin/publishing-studio/some-motor/compose-thread';
import { verifySomeLinkShowsArticle } from '@/lib/admin/publishing-studio/some-motor/link-verify';
import { runSomeQualityGates } from '@/lib/admin/publishing-studio/some-motor/quality-gates';
import { mirrorBodyTextFromThreadParts } from '@/lib/admin/publishing-studio/some-motor/thread-publish-sync';

const LLM_UNAVAILABLE =
  'Lokal AI er ikke tilgjengelig for trådbygging — utkastet kan ikke markeres publiseringsklart.';

export async function composeSomeThreadWithOptionalLlm(
  input: ComposeThreadInput & {
    channel: PublishingSomeChannel;
    relatedTitle?: string | null;
  },
): Promise<ComposeThreadResult> {
  if (!isAnswerLlmConfigured()) {
    return { ok: false, parts: [], flagReason: LLM_UNAVAILABLE };
  }

  const prompt = [
    'Du skriver en SoMe-tråd på bokmål for Folkets Meninger (2–3 korte innlegg).',
    'Kun fakta fra kilden. Ingen overskrifter, ingen «Kilder:», ingen redaksjonelle merknader.',
    'Hvert innlegg skal være en eller to fullstendige setninger med punktum til slutt.',
    'Dekk hvem som foreslår eller åpner høring, hva det gjelder, dato/frist, og motpart/utfall når det finnes.',
    'Svar med JSON-array med 2 eller 3 strenger (kun tekst, ingen nummerering).',
    '',
    `Kanal: ${input.channel}`,
    `Tittel: ${input.relatedTitle ?? '—'}`,
    '',
    'Kilde:',
    input.corpus.slice(0, 12_000),
  ].join('\n');

  try {
    const raw = await generateWithAnswerLlm(prompt, { timeoutMs: 55_000 });
    const match = raw.match(/\[[\s\S]*\]/);
    if (!match) {
      return {
        ok: false,
        parts: [],
        flagReason: 'Lokal AI returnerte ikke en gyldig tråd — prøv på nytt.',
      };
    }
    const parsed = JSON.parse(match[0]) as unknown;
    if (!Array.isArray(parsed) || parsed.length < 2) {
      return {
        ok: false,
        parts: [],
        flagReason: 'Lokal AI returnerte for få tråddeler.',
      };
    }
    const parts = parsed
      .filter((line): line is string => typeof line === 'string')
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .slice(0, 3)
      .map((bodyText, partIndex) => ({ partIndex, bodyText }));

    if (parts.length < 2) {
      return { ok: false, parts: [], flagReason: 'Lokal AI returnerte for få tråddeler.' };
    }

    const link = input.linkUrl?.trim() ?? '';
    let linkReachable: boolean | null = null;
    if (link) {
      const check = await verifySomeLinkShowsArticle(link);
      linkReachable = check.ok;
    }

    const bodyText = mirrorBodyTextFromThreadParts(parts);
    const gate = runSomeQualityGates({
      channel: input.channel,
      bodyText,
      linkUrl: input.linkUrl,
      hashtags: input.hashtags,
      threadParts: parts,
      generationFingerprint: input.generationFingerprint,
      internalFactReceipt: input.internalFactReceipt,
      sourceCorpus: input.corpus,
      relatedTitle: input.relatedTitle ?? null,
      linkReachable,
      skipSubstanceCheck: false,
    });
    if (!gate.ok) {
      return {
        ok: false,
        parts: [],
        flagReason: gate.reasons[0] ?? 'Tråden bestod ikke kvalitetssperren etter AI-generering.',
      };
    }
    return { ok: true, parts, flagReason: null };
  } catch {
    return {
      ok: false,
      parts: [],
      flagReason: 'Lokal AI feilet under trådbygging.',
    };
  }
}