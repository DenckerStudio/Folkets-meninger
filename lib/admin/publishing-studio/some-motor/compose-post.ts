import {
  composeSomePostText,
  effectiveSomeTextLength,
  normalizeHashtags,
  SOME_CHANNEL_CHAR_LIMITS,
  type PublishingSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import {
  isPublishingReadySomeBody,
  truncatePostBodyToLimit,
} from '@/lib/admin/publishing-studio/some-motor/text-complete';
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
  const composedLength = (candidateBody: string) =>
    effectiveSomeTextLength(
      channel,
      composeSomePostText({
        body: candidateBody,
        linkUrl,
        hashtags: ['#FolketsMeninger'],
      }),
    );
  return truncatePostBodyToLimit(body, limit, composedLength);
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
      'Ikke skriv interne saksnummer (f.eks. Stortingssak 200431) eller metatekst om «stortingssak» uten innhold.',
      'Bruk bare eksakte datoer fra faktablokken — ingen «i dag», «nylig» eller «snart».',
      'Fullstendige setninger. Ikke skriv generiske «les mer her» uten politisk innhold.',
      'Nevn høyst to navngitte representanter; bruk parti når flere står bak forslaget.',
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

  const templateBody = deterministicBody(args.deterministicTemplate);

  body = truncateToLimit(args.channel, body, args.linkUrl);
  if (copySource === 'ai' && !isPublishingReadySomeBody(body)) {
    copySource = 'deterministic';
    body = truncateToLimit(args.channel, templateBody, args.linkUrl);
  }
  if (!body.trim()) {
    body = truncateToLimit(args.channel, templateBody, args.linkUrl);
  }
  if (!body.trim()) {
    const titleFromTemplate =
      templateBody.match(/Bloggtittel:\s*(.+)$/i)?.[1]?.trim() ?? templateBody;
    body = truncateToLimit(args.channel, titleFromTemplate, args.linkUrl);
  }
  const composedPreview = composeSomePostText({
    body,
    linkUrl: args.linkUrl,
    hashtags,
  });

  return { bodyText: body, hashtags, composedPreview, linkUrl: args.linkUrl, copySource };
}