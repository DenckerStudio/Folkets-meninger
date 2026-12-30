import { generateWithAnswerLlm, isAnswerLlmConfigured, resolveAnswerLlmConfig } from '@/lib/blog/answer-llm';
import {
  buildOllamaGenerateBody,
  resolveOllamaGenerateText,
  resolveOllamaThinkFlag,
} from '@/lib/blog/ollama-generate';
import type { NyhetsbrevDraftItem, NyhetsbrevWeekStats } from '@/lib/admin/nyhetsbrev/types';

const DEFAULT_INTRO_MODEL = 'gemma4:12b-it-qat';

function resolveNewsletterIntroModel(): string {
  return (
    process.env.NEWSLETTER_INTRO_LLM_MODEL?.trim() ||
    process.env.ANSWER_LLM_MODEL?.trim() ||
    DEFAULT_INTRO_MODEL
  );
}

export async function draftNyhetsbrevIntroText(input: {
  windowLabel: string;
  stats: NyhetsbrevWeekStats;
  itemTitles: string[];
}): Promise<{ text: string; source: 'ai' | 'none' }> {
  if (!isAnswerLlmConfigured()) {
    return { text: '', source: 'none' };
  }

  const facts = {
    periode: input.windowLabel,
    nyeBrukere: input.stats.newUsers,
    stemmer: input.stats.votesCast,
    overskrifter: input.itemTitles.slice(0, 12),
  };

  const prompt = [
    'Skriv maks to korte setninger på bokmål som innledning i et nyhetsbrev.',
    'Bruk kun fakta fra JSON — ingen nye tall, datoer eller lenker.',
    'Ingen brukernavn, ingen sitater fra nettdebatt, ingen relative tidsuttrykk (som «denne uken»).',
    'Nevn konkret periode med eksakte datoer hvis du refererer til tidsrom.',
    '',
    JSON.stringify(facts),
  ].join('\n');

  const model = resolveNewsletterIntroModel();
  const config = resolveAnswerLlmConfig();
  if (!config) return { text: '', source: 'none' };

  if (model === config.model) {
    try {
      const ai = await generateWithAnswerLlm(prompt, { timeoutMs: 12_000, temperature: 0.35 });
      const trimmed = ai?.trim();
      if (trimmed && trimmed.length >= 12) {
        return { text: trimmed, source: 'ai' };
      }
    } catch {
      return { text: '', source: 'none' };
    }
    return { text: '', source: 'none' };
  }

  const url = `${config.baseUrl}/api/generate`;
  const body = buildOllamaGenerateBody({
    model,
    prompt,
    stream: false,
    think: resolveOllamaThinkFlag('NEWSLETTER_INTRO_LLM_THINK', false),
    temperature: 0.35,
    numPredict: 256,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return { text: '', source: 'none' };
    const json = (await res.json()) as Parameters<typeof resolveOllamaGenerateText>[0];
    const trimmed = resolveOllamaGenerateText(json).trim();
    if (trimmed.length >= 12) {
      return { text: trimmed, source: 'ai' };
    }
  } catch {
    clearTimeout(timer);
  }
  return { text: '', source: 'none' };
}

export function collectItemTitlesForIntro(items: NyhetsbrevDraftItem[]): string[] {
  return items.filter((item) => item.kind !== 'stats').map((item) => item.title.trim()).filter(Boolean);
}