import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import type {
  EditorialInsightReaderSignal,
  EditorialInsightThemeGroup,
  EditorialInsightTopPageRow,
} from '@/lib/admin/editorial-insight/types';

export type ThemeGroupingInput = {
  pages: EditorialInsightTopPageRow[];
  searchKeywords: Array<{ keyword: string; hits: number }>;
  readerSignals: EditorialInsightReaderSignal[];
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

/** Deterministisk gruppering uten AI — brukes som fallback og baseline. */
export function groupInsightThemesDeterministic(
  input: ThemeGroupingInput,
  limit = 8,
): EditorialInsightThemeGroup[] {
  type Acc = {
    title: string;
    relatedPaths: string[];
    relatedKeywords: string[];
    signals: string[];
    score: number;
    suggestedAction: string;
  };

  const buckets = new Map<string, Acc>();

  const ensure = (key: string, title: string): Acc => {
    const existing = buckets.get(key);
    if (existing) return existing;
    const acc: Acc = {
      title,
      relatedPaths: [],
      relatedKeywords: [],
      signals: [],
      score: 0,
      suggestedAction: 'Vurder redaksjonelt svar eller oppfølging.',
    };
    buckets.set(key, acc);
    return acc;
  };

  for (const page of input.pages) {
    const key = tokenKey(page.label) || tokenKey(page.path) || page.path;
    const bucket = ensure(key, page.label);
    bucket.relatedPaths.push(page.path);
    bucket.score += page.views;
    if (page.gap?.hasGap) {
      bucket.suggestedAction = page.gap.summary;
    }
  }

  for (const row of input.searchKeywords.slice(0, 15)) {
    const key = tokenKey(row.keyword) || row.keyword;
    const bucket = ensure(key, row.keyword.charAt(0).toUpperCase() + row.keyword.slice(1));
    bucket.relatedKeywords.push(row.keyword);
    bucket.score += row.hits;
    bucket.suggestedAction = 'Lag forklarende blogginnlegg eller begrepsartikkel.';
  }

  for (const signal of input.readerSignals.slice(0, 12)) {
    const key = tokenKey(signal.label) || signal.id;
    const bucket = ensure(key, signal.label.slice(0, 80));
    bucket.signals.push(signal.label);
    bucket.score += signal.hits;
  }

  return [...buckets.values()]
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'nb'))
    .slice(0, limit)
    .map((row, index) => ({
      id: `theme:${index + 1}`,
      title: row.title,
      score: row.score,
      suggestedAction: row.suggestedAction,
      relatedPaths: [...new Set(row.relatedPaths)].slice(0, 6),
      relatedKeywords: [...new Set(row.relatedKeywords)].slice(0, 6),
      readerSignals: [...new Set(row.signals)].slice(0, 4),
      groupedBy: 'deterministic' as const,
    }));
}

const AI_GROUP_TIMEOUT_MS = 12_000;

export async function groupInsightThemesHybrid(
  input: ThemeGroupingInput,
): Promise<{ themes: EditorialInsightThemeGroup[]; aiUsed: boolean }> {
  const baseline = groupInsightThemesDeterministic(input);
  if (!isAnswerLlmConfigured() || baseline.length === 0) {
    return { themes: baseline, aiUsed: false };
  }

  const prompt = `Du er redaksjonsassistent for Folkets Meninger (norsk bokmål).
Grupper disse signalene i maks 6 temaer. Svar KUN med JSON-array:
[{"title":"...","suggestedAction":"...","memberLabels":["..."]}]

Sider:
${input.pages
  .slice(0, 12)
  .map((p) => `- ${p.label} (${p.path})`)
  .join('\n')}

Søk:
${input.searchKeywords
  .slice(0, 10)
  .map((s) => `- ${s.keyword} (${s.hits})`)
  .join('\n')}

Lesersignaler (anonymisert):
${input.readerSignals
  .slice(0, 8)
  .map((s) => `- ${s.label}`)
  .join('\n')}`;

  try {
    const raw = await generateWithAnswerLlm(prompt, { timeoutMs: AI_GROUP_TIMEOUT_MS });
    const parsed = JSON.parse(raw) as Array<{
      title?: string;
      suggestedAction?: string;
      memberLabels?: string[];
    }>;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return { themes: baseline, aiUsed: false };
    }
    const themes: EditorialInsightThemeGroup[] = parsed.slice(0, 8).map((row, index) => ({
      id: `theme-ai:${index + 1}`,
      title: typeof row.title === 'string' && row.title.trim() ? row.title.trim() : `Tema ${index + 1}`,
      score: 0,
      suggestedAction:
        typeof row.suggestedAction === 'string' && row.suggestedAction.trim()
          ? row.suggestedAction.trim()
          : 'Vurder neste redaksjonelle steg.',
      relatedPaths: [],
      relatedKeywords: Array.isArray(row.memberLabels)
        ? row.memberLabels.filter((v): v is string => typeof v === 'string').slice(0, 8)
        : [],
      readerSignals: [],
      groupedBy: 'ai' as const,
    }));
    return { themes, aiUsed: true };
  } catch {
    return { themes: baseline, aiUsed: false };
  }
}