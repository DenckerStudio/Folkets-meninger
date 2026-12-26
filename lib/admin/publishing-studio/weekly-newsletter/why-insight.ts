import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';

export type WeeklySearchWhyInput = {
  topPages: Array<{ path: string; label: string; views: number }>;
  topSearches: Array<{ query: string; count: number }>;
};

function deterministicWhySummary(input: WeeklySearchWhyInput): string {
  const pages = input.topPages
    .slice(0, 3)
    .map((row) => `${row.label} (${row.views.toLocaleString('nb-NO')} visninger)`)
    .join('; ');
  const searches = input.topSearches
    .slice(0, 3)
    .map((row) => `«${row.query}» (${row.count.toLocaleString('nb-NO')} søk)`)
    .join('; ');

  const parts: string[] = [];
  if (pages) parts.push(`Mest trafikk til ${pages}.`);
  if (searches) parts.push(`Topp søk denne uken: ${searches}.`);
  if (parts.length === 0) {
    return 'Vi har ikke nok førsteparts tall denne uken til å forklare trenden — bruk tallene fra Rybbit og søkeloggen som utgangspunkt.';
  }
  return parts.join(' ');
}

export async function buildWeeklySearchWhySummary(
  input: WeeklySearchWhyInput,
): Promise<{ text: string; source: 'ai' | 'deterministic' }> {
  const baseline = deterministicWhySummary(input);
  if (!isAnswerLlmConfigured()) {
    return { text: baseline, source: 'deterministic' };
  }

  const prompt = [
    'Du skriver én kort konklusjon på bokmål for et redaksjonelt nyhetsbrev.',
    'Bruk KUN tall og stier fra faktablokken. Ikke finn på nye tall.',
    'Maks 2 setninger.',
    '',
    'Faktablokk:',
    JSON.stringify(input, null, 2),
  ].join('\n');

  try {
    const ai = await generateWithAnswerLlm(prompt, { timeoutMs: 12_000 });
    const trimmed = ai?.trim();
    if (trimmed && trimmed.length >= 20) {
      return { text: trimmed, source: 'ai' };
    }
  } catch {
    // fall through
  }

  return { text: baseline, source: 'deterministic' };
}