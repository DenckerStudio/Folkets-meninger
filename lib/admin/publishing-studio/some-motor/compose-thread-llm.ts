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

type LlmThreadInput = ComposeThreadInput & {
  channel: PublishingSomeChannel;
  relatedTitle?: string | null;
};

function buildThreadPrompt(input: LlmThreadInput, gateRetryReasons?: string[]): string {
  const lines = [
    'Du skriver en SoMe-tråd på bokmål for Folkets Meninger (2–3 korte innlegg).',
    'Kun fakta fra kilden. Ingen overskrifter, ingen «Kilder:», ingen redaksjonelle merknader.',
    'Hvert innlegg skal være en eller to fullstendige setninger med punktum til slutt.',
    'Del 1: hvem foreslår eller åpner høring, og hva det gjelder.',
    'Senere deler: frist/behandling, innstilling eller annen ny fakta — ikke gjenta del 1.',
    'Svar med JSON-array med 2 eller 3 strenger (kun tekst, ingen nummerering).',
    '',
    `Kanal: ${input.channel}`,
    `Tittel: ${input.relatedTitle ?? '—'}`,
  ];
  if (gateRetryReasons?.length) {
    lines.push(
      '',
      'Forrige forsøk bestod ikke kvalitetssperren. Rett dette:',
      ...gateRetryReasons.map((r) => `- ${r}`),
    );
  }
  lines.push('', 'Kilde:', input.corpus.slice(0, 12_000));
  return lines.join('\n');
}

async function generateThreadPartsFromLlm(
  input: LlmThreadInput,
  gateRetryReasons?: string[],
): Promise<
  | { ok: true; parts: Array<{ partIndex: number; bodyText: string }> }
  | { ok: false; flagReason: string }
> {
  const prompt = buildThreadPrompt(input, gateRetryReasons);
  const raw = await generateWithAnswerLlm(prompt, { timeoutMs: 55_000 });
  const match = raw.match(/\[[\s\S]*\]/);
  if (!match) {
    return {
      ok: false,
      flagReason: 'Lokal AI returnerte ikke en gyldig tråd — prøv på nytt.',
    };
  }
  const parsed = JSON.parse(match[0]) as unknown;
  if (!Array.isArray(parsed) || parsed.length < 2) {
    return { ok: false, flagReason: 'Lokal AI returnerte for få tråddeler.' };
  }
  const parts = parsed
    .filter((line): line is string => typeof line === 'string')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((bodyText, partIndex) => ({ partIndex, bodyText }));

  if (parts.length < 2) {
    return { ok: false, flagReason: 'Lokal AI returnerte for få tråddeler.' };
  }
  return { ok: true, parts };
}

async function gateGeneratedThread(
  input: LlmThreadInput,
  parts: Array<{ partIndex: number; bodyText: string }>,
): Promise<{ ok: boolean; reasons: string[] }> {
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
  return { ok: gate.ok, reasons: gate.reasons };
}

export async function composeSomeThreadWithOptionalLlm(input: LlmThreadInput): Promise<ComposeThreadResult> {
  if (!isAnswerLlmConfigured()) {
    return { ok: false, parts: [], flagReason: LLM_UNAVAILABLE };
  }

  try {
    const first = await generateThreadPartsFromLlm(input);
    if (!first.ok) return { ok: false, parts: [], flagReason: first.flagReason };

    let parts = first.parts;
    let gate = await gateGeneratedThread(input, parts);

    if (!gate.ok) {
      const retry = await generateThreadPartsFromLlm(input, gate.reasons.slice(0, 6));
      if (retry.ok) {
        const retryGate = await gateGeneratedThread(input, retry.parts);
        if (retryGate.ok) {
          return { ok: true, parts: retry.parts, flagReason: null };
        }
        gate = retryGate;
        parts = retry.parts;
      }
      return {
        ok: false,
        parts: [],
        flagReason: gate.reasons.join(' ') || 'Tråden bestod ikke kvalitetssperren etter AI-generering.',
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