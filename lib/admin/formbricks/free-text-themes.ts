import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import type { FormbricksFreeTextTheme, FormbricksFreeTextThemeResult } from '@/lib/admin/formbricks/types';

const MAX_ANSWERS_FOR_AI = 40;
const MAX_THEMES = 6;
const ANSWER_ID_RE = /^a\d+$/;

export type FormbricksAnswerCatalogEntry = {
  id: string;
  text: string;
};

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

/** Stabile svar-id-er (`a0` …) fra rå Formbricks-liste; duplikate svar får egne id-er. */
export function buildFormbricksAnswerCatalog(answers: string[]): FormbricksAnswerCatalogEntry[] {
  const catalog: FormbricksAnswerCatalogEntry[] = [];
  answers.forEach((answer, index) => {
    const text = answer.trim();
    if (text.length < 4) return;
    catalog.push({ id: `a${index}`, text });
  });
  return catalog;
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

type AiThemeRow = FormbricksFreeTextTheme & { answerIds?: string[] };

function totalThemeAnswerCount(themes: FormbricksFreeTextTheme[]): number {
  return themes.reduce((sum, theme) => sum + (theme.answerCount ?? 0), 0);
}

export function markAiThemesSampleScope(
  themes: FormbricksFreeTextTheme[],
  scope: number,
  eligible: number,
): FormbricksFreeTextTheme[] {
  if (scope >= eligible) return themes;
  return themes.map((theme) => ({
    ...theme,
    answerCountScope: scope,
    answerCountEligible: eligible,
    summary: `${theme.summary} (Telling gjelder ${scope} av ${eligible} svar.)`,
  }));
}

function parseAnswerId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.trim();
  return ANSWER_ID_RE.test(id) ? id : null;
}

/** Valider AI-tildeling: kjente id-er, høyst én gang per svar totalt. */
export function applyAnswerIdsToAiThemes(
  themes: AiThemeRow[],
  catalog: FormbricksAnswerCatalogEntry[],
): FormbricksFreeTextTheme[] {
  const validIds = new Set(catalog.map((entry) => entry.id));
  const claimed = new Set<string>();
  return themes.map((theme) => {
    const candidates = (theme.answerIds ?? [])
      .map((id) => parseAnswerId(id))
      .filter((id): id is string => Boolean(id))
      .filter((id) => validIds.has(id) && !claimed.has(id));
    candidates.forEach((id) => claimed.add(id));
    const { answerIds: _omit, ...rest } = theme;
    return { ...rest, answerCount: candidates.length };
  });
}

function parseAiThemesJson(raw: string): AiThemeRow[] | null {
  const trimmed = raw.trim();
  const jsonStart = trimmed.indexOf('[');
  const jsonEnd = trimmed.lastIndexOf(']');
  if (jsonStart < 0 || jsonEnd <= jsonStart) return null;
  try {
    const parsed = JSON.parse(trimmed.slice(jsonStart, jsonEnd + 1)) as unknown;
    if (!Array.isArray(parsed)) return null;
    const themes: AiThemeRow[] = [];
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
      const answerIds = Array.isArray(record.answerIds)
        ? record.answerIds
            .map((id) => parseAnswerId(id))
            .filter((id): id is string => Boolean(id))
        : [];
      if (!title || !summary) continue;
      themes.push({ title, summary, exampleQuotes: quotes, answerIds });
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
  const catalog = buildFormbricksAnswerCatalog(args.answers);
  if (catalog.length === 0) {
    return { ok: true, groupedBy: 'deterministic', themes: [] };
  }

  const deterministicTexts = catalog.map((entry) => entry.text);
  const baseline = summarizeFreeTextThemesDeterministic(deterministicTexts);

  if (!isAnswerLlmConfigured() || catalog.length < 3) {
    return { ok: true, groupedBy: 'deterministic', themes: baseline };
  }

  const sample = catalog.slice(0, MAX_ANSWERS_FOR_AI);
  const prompt = [
    'Du er redaksjonell analytiker for nettavisen Folkets Meninger.',
    'Grupper anonyme fritekstsvar fra en Formbricks-undersøkelse i norske temaer.',
    'Svar KUN med gyldig JSON: en liste med objekter { "title", "summary", "exampleQuotes", "answerIds" }.',
    'answerIds: alle svar-id du plasserer i temaet (fra listen under). Hvert id kan kun brukes i ett tema.',
    'Ikke ta med personnavn, e-post eller identifiserbare detaljer.',
    `Undersøkelse: ${args.surveyName}`,
    'Svar:',
    ...sample.map((entry) => `[${entry.id}] ${entry.text.slice(0, 300)}`),
  ].join('\n');

  try {
    const text = await generateWithAnswerLlm(prompt, { timeoutMs: 12_000 });
    const parsed = parseAiThemesJson(text);
    if (parsed) {
      const scopedThemes = applyAnswerIdsToAiThemes(parsed, sample);
      if (totalThemeAnswerCount(scopedThemes) === 0) {
        return { ok: true, groupedBy: 'deterministic', themes: baseline };
      }
      return {
        ok: true,
        groupedBy: 'ai',
        themes: markAiThemesSampleScope(scopedThemes, sample.length, catalog.length),
      };
    }
  } catch {
    // fall through
  }

  return { ok: true, groupedBy: 'deterministic', themes: baseline };
}