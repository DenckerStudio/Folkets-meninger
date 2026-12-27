import {
  composeSomePostText,
  effectiveSomeTextLength,
  normalizeHashtags,
  SOME_CHANNEL_CHAR_LIMITS,
  type PublishingSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';

export type ComposeSomeMotorPostResult = {
  bodyText: string;
  hashtags: string[];
  composedPreview: string;
  linkUrl: string | null;
  copySource: 'deterministic' | 'ai';
};

function truncateToLimit(channel: PublishingSomeChannel, body: string, linkUrl: string | null): string {
  const limit = SOME_CHANNEL_CHAR_LIMITS[channel];
  let candidate = body.trim();
  const composed = () =>
    composeSomePostText({ body: candidate, linkUrl, hashtags: ['#FolketsMeninger'] });

  while (effectiveSomeTextLength(channel, composed()) > limit && candidate.length > 40) {
    candidate = `${candidate.slice(0, Math.max(40, candidate.length - 12)).trim()}…`;
  }
  return candidate;
}

function deterministicBody(template: string): string {
  return template.replace(/\s+/g, ' ').trim();
}

export async function composeSomeMotorPost(args: {
  channel: PublishingSomeChannel;
  linkUrl: string | null;
  deterministicTemplate: string;
  llmFactsBlock: string;
  skipLlm?: boolean;
}): Promise<ComposeSomeMotorPostResult> {
  const hashtags = normalizeHashtags(['FolketsMeninger']);
  let body = deterministicBody(args.deterministicTemplate);
  let copySource: 'deterministic' | 'ai' = 'deterministic';

  if (!args.skipLlm && isAnswerLlmConfigured()) {
    const prompt = [
      'Skriv ett kort sosiale-medier-innlegg på bokmål for Folkets Meninger.',
      `Maks ${SOME_CHANNEL_CHAR_LIMITS[args.channel]} tegn inkludert lenke og emneknagg (ikke skriv lenken eller emneknagg selv).`,
      'Forklar sakens substans: hva som er foreslått eller vedtatt, hvem som står bak, konkrete konsekvenser, stemmeresultat og frister når det finnes i faktablokken.',
      'Kun fakta fra blokken under. Ikke gjett motiv. Ikke sitér brukere. Ikke nevn Reddit.',
      'Bruk bare eksakte datoer fra faktablokken — ingen «i dag», «nylig» eller «snart».',
      'Fullstendige setninger. Ikke skriv generiske «les mer her» uten politisk innhold.',
      '',
      'Faktablokk:',
      args.llmFactsBlock,
    ].join('\n');

    try {
      const ai = await generateWithAnswerLlm(prompt, { timeoutMs: 12_000 });
      const trimmed = ai?.trim();
      if (trimmed && trimmed.length >= 20) {
        body = trimmed;
        copySource = 'ai';
      }
    } catch {
      // fallback
    }
  }

  body = truncateToLimit(args.channel, body, args.linkUrl);
  const composedPreview = composeSomePostText({
    body,
    linkUrl: args.linkUrl,
    hashtags,
  });

  return { bodyText: body, hashtags, composedPreview, linkUrl: args.linkUrl, copySource };
}