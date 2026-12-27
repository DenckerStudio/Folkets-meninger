import 'server-only';

import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import type { EditorialInsightThemeGroup } from '@/lib/admin/editorial-insight/types';

export type InsightNewsValueScore = {
  newsValueScore: number;
  rationale: string;
  aiUsed: boolean;
};

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function computeDeterministicNewsValueScore(theme: EditorialInsightThemeGroup): InsightNewsValueScore {
  const pathBoost = Math.min(40, theme.relatedPaths.length * 6);
  const keywordBoost = Math.min(25, theme.relatedKeywords.length * 5);
  const signalBoost = Math.min(20, theme.readerSignals.length * 4);
  const raw = Math.log10(Math.max(1, theme.score)) * 22 + pathBoost + keywordBoost + signalBoost;
  const newsValueScore = clampScore(raw);
  return {
    newsValueScore,
    rationale: `Deterministisk score fra trafikk (${theme.score.toLocaleString('nb-NO')}), sider og signaler.`,
    aiUsed: false,
  };
}

const AI_TIMEOUT_MS = 8_000;

export async function enrichThemeWithNewsValue(
  theme: EditorialInsightThemeGroup,
): Promise<EditorialInsightThemeGroup & InsightNewsValueScore> {
  const baseline = computeDeterministicNewsValueScore(theme);

  if (!isAnswerLlmConfigured()) {
    return { ...theme, ...baseline };
  }

  const prompt = [
    'Du er redaksjonssjef for Folkets Meninger (norsk bokmål).',
    'Vurder nyhetsverdi (0–100) for et redaksjonelt tema basert på tallene under.',
    'Svar KUN med JSON: { "newsValueScore": number, "rationale": string }',
    'Ikke nevn Reddit eller brukernavn.',
    `Tema: ${theme.title}`,
    `Aggregert score: ${theme.score}`,
    `Forslag: ${theme.suggestedAction}`,
    theme.relatedKeywords.length ? `Nøkkelord: ${theme.relatedKeywords.join(', ')}` : '',
    theme.readerSignals.length ? `Lesersignaler: ${theme.readerSignals.slice(0, 5).join('; ')}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const raw = await generateWithAnswerLlm(prompt, { timeoutMs: AI_TIMEOUT_MS });
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start < 0 || end <= start) {
      return { ...theme, ...baseline };
    }
    const parsed = JSON.parse(raw.slice(start, end + 1)) as {
      newsValueScore?: unknown;
      rationale?: unknown;
    };
    const aiScore =
      typeof parsed.newsValueScore === 'number' ? clampScore(parsed.newsValueScore) : baseline.newsValueScore;
    const rationale =
      typeof parsed.rationale === 'string' && parsed.rationale.trim()
        ? parsed.rationale.trim().slice(0, 400)
        : baseline.rationale;
    return {
      ...theme,
      newsValueScore: aiScore,
      rationale,
      aiUsed: true,
    };
  } catch {
    return { ...theme, ...baseline };
  }
}

export async function enrichInsightThemesWithNewsValue(
  themes: EditorialInsightThemeGroup[],
  limit = 8,
): Promise<Array<EditorialInsightThemeGroup & InsightNewsValueScore>> {
  const slice = themes.slice(0, limit);
  return Promise.all(slice.map((theme) => enrichThemeWithNewsValue(theme)));
}