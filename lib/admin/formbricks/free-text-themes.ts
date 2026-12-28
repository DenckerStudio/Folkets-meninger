import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import type { FormbricksFreeTextTheme, FormbricksFreeTextThemeResult } from '@/lib/admin/formbricks/types';

const MAX_ANSWERS_FOR_AI = 40;
const MAX_THEMES = 6;

function tokenKey(value: string): string {
  return value
    .toLocaleLowerCase('nb-NO')
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((part) => part.length > 2)
    .slice(0, 3)
    .join(' ')
    .trim();
}

export function summarizeFreeTextThemesDeterministic(answers: string[]): FormbricksFreeTextTheme[] {
  type Acc = { count: number; examples: string[] };
  const buckets = new Map<string, Acc>();

  for (const answer of answers) {
    const trimmed = answer.trim();
    if (trimmed.length < 4) continue;
    const key = tokenKey(trimmed) || trimmed.slice(0, 40);
    const acc = buckets.get(key) ?? { count: 0, examples: [] };
    acc.count += 1;
    if (acc.examples.length < 3 && !acc.examples.includes(trimmed)) {
      acc.examples.push(trimmed.slice(0, 160));
    }
    buckets.set(key, acc);
  }

  return [...buckets.entries()]
    .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0], 'nb'))
    .slice(0, MAX_THEMES)
    .map(([key, acc]) => ({
      title: key.charAt(0).toUpperCase() + key.slice(1),
      summary: `${acc.count} svar handler om dette temaet.`,
      exampleQuotes: acc.examples,
      answerCount: acc.count,
    }));
}

function scoreAnswerAgainstTheme(theme: FormbricksFreeTextTheme, answer: string): number {
  const lower = answer.trim().toLowerCase();
  if (lower.length < 4) return 0;
  const quotes = theme.exampleQuotes
    .map((q) => q.trim().toLowerCase())
    .filter((q) => q.length >= 8);
  let best = 0;
  for (const quote of quotes) {
    if (lower.includes(quote)) {
      best = Math.max(best, quote.length);
    } else if (quote.includes(lower.slice(0, 80))) {
      best = Math.max(best, Math.min(quote.length, lower.length));
    }
  }
  const titleTokens = tokenKey(theme.title).split(/\s+/).filter(Boolean);
  const answerTokens = new Set(tokenKey(lower).split(/\s+/).filter(Boolean));
  const titleOverlap = titleTokens.filter((token) => answerTokens.has(token)).length;
  if (titleOverlap > 0) {
    best = Math.max(best, titleOverlap * 6);
  }
  return best;
}

/** Tildel hvert svar til nøyaktig ett tema (høyest score; ved likt: laveste indeks). */
function assignAnswerCountsToThemes(
  themes: FormbricksFreeTextTheme[],
  answers: string[],
): FormbricksFreeTextTheme[] {
  const counts = new Array<number>(themes.length).fill(0);
  for (const answer of answers) {
    let bestIndex = -1;
    let bestScore = 0;
    for (let index = 0; index < themes.length; index += 1) {
      const score = scoreAnswerAgainstTheme(themes[index], answer);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    }
    if (bestIndex >= 0 && bestScore > 0) {
      counts[bestIndex] += 1;
    }
  }
  return themes.map((theme, index) => ({
    ...theme,
    answerCount: theme.answerCount ?? counts[index],
  }));
}

function parseAiThemesJson(raw: string): FormbricksFreeTextTheme[] | null {
  const trimmed = raw.trim();
  const jsonStart = trimmed.indexOf('[');
  const jsonEnd = trimmed.lastIndexOf(']');
  if (jsonStart < 0 || jsonEnd <= jsonStart) return null;
  try {
    const parsed = JSON.parse(trimmed.slice(jsonStart, jsonEnd + 1)) as unknown;
    if (!Array.isArray(parsed)) return null;
    const themes: FormbricksFreeTextTheme[] = [];
    for (const row of parsed) {
      if (!row || typeof row !== 'object') continue;
      const record = row as Record<string, unknown>;
      const title = typeof record.title === 'string' ? record.title.trim() : '';
      const summary = typeof record.summary === 'string' ? record.summary.trim() : '';
      const quotes = Array.isArray(record.exampleQuotes)
        ? record.exampleQuotes
            .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
            .map((q) => q.trim().slice(0, 200))
            .slice(0, 3)
        : [];
      if (!title || !summary) continue;
      themes.push({ title, summary, exampleQuotes: quotes });
    }
    return themes.length > 0 ? themes.slice(0, MAX_THEMES) : null;
  } catch {
    return null;
  }
}

export async function summarizeFormbricksFreeTextThemes(args: {
  surveyName: string;
  answers: string[];
}): Promise<FormbricksFreeTextThemeResult> {
  const unique = [...new Set(args.answers.map((a) => a.trim()).filter((a) => a.length >= 4))];
  if (unique.length === 0) {
    return { ok: true, groupedBy: 'deterministic', themes: [] };
  }

  const baseline = summarizeFreeTextThemesDeterministic(unique);

  if (!isAnswerLlmConfigured() || unique.length < 3) {
    return {
      ok: true,
      groupedBy: 'deterministic',
      themes: assignAnswerCountsToThemes(baseline, unique),
    };
  }

  const sample = unique.slice(0, MAX_ANSWERS_FOR_AI);
  const prompt = [
    'Du er redaksjonell analytiker for nettavisen Folkets Meninger.',
    'Grupper anonyme fritekstsvar fra en Formbricks-undersøkelse i norske temaer.',
    'Svar KUN med gyldig JSON: en liste med objekter { "title", "summary", "exampleQuotes" }.',
    'Ikke ta med personnavn, e-post eller identifiserbare detaljer.',
    `Undersøkelse: ${args.surveyName}`,
    'Svar:',
    ...sample.map((line, index) => `${index + 1}. ${line.slice(0, 300)}`),
  ].join('\n');

  try {
    const text = await generateWithAnswerLlm(prompt, { timeoutMs: 12_000 });
    const parsed = parseAiThemesJson(text);
    if (parsed) {
      return {
        ok: true,
        groupedBy: 'ai',
        themes: assignAnswerCountsToThemes(parsed, unique),
      };
    }
  } catch {
    // fall through
  }

  return {
    ok: true,
    groupedBy: 'deterministic',
    themes: assignAnswerCountsToThemes(baseline, unique),
  };
}