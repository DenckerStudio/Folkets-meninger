import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import { stableInsightThemeId } from '@/lib/admin/editorial-insight/stable-theme-id';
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
    .map((row) => ({
      id: stableInsightThemeId(row.title, [
        ...row.relatedPaths,
        ...row.relatedKeywords,
        ...row.signals,
      ]),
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

function normalizeLabel(value: string): string {
  return value.toLocaleLowerCase('nb-NO').trim();
}

function resolveAiThemeFromBaseline(
  baseline: EditorialInsightThemeGroup[],
  title: string,
  memberLabels: string[],
): {
  score: number;
  suggestedAction: string;
  relatedPaths: string[];
  relatedKeywords: string[];
  readerSignals: string[];
} {
  const titleKey = normalizeLabel(title);
  const members = new Set(memberLabels.map((label) => normalizeLabel(label)).filter(Boolean));

  const direct = baseline.find((row) => normalizeLabel(row.title) === titleKey);
  if (direct) {
    return {
      score: direct.score,
      suggestedAction: direct.suggestedAction,
      relatedPaths: direct.relatedPaths,
      relatedKeywords: direct.relatedKeywords,
      readerSignals: direct.readerSignals,
    };
  }

  const relatedPaths: string[] = [];
  const relatedKeywords: string[] = [];
  const readerSignals: string[] = [];
  let score = 0;
  let suggestedAction = 'Vurder neste redaksjonelle steg.';

  for (const row of baseline) {
    const rowTitle = normalizeLabel(row.title);
  const overlapsMember = [...members].some(
      (member) => member.includes(rowTitle) || rowTitle.includes(member),
    );
    if (!overlapsMember) continue;
    score += row.score;
    suggestedAction = row.suggestedAction || suggestedAction;
    relatedPaths.push(...row.relatedPaths);
    relatedKeywords.push(...row.relatedKeywords);
    readerSignals.push(...row.readerSignals);
  }

  if (score === 0 && members.size > 0) {
    for (const row of baseline) {
      for (const path of row.relatedPaths) {
        if ([...members].some((member) => normalizeLabel(path).includes(member))) {
          score += Math.max(1, Math.floor(row.score / 2));
          relatedPaths.push(...row.relatedPaths);
        }
      }
      for (const keyword of row.relatedKeywords) {
        if (members.has(normalizeLabel(keyword))) {
          score += Math.max(1, row.score);
          relatedKeywords.push(...row.relatedKeywords);
        }
      }
    }
  }

  return {
    score: score > 0 ? score : memberLabels.length * 3,
    suggestedAction,
    relatedPaths: [...new Set(relatedPaths)].slice(0, 8),
    relatedKeywords: [...new Set(relatedKeywords)].slice(0, 8),
    readerSignals: [...new Set(readerSignals)].slice(0, 4),
  };
}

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
    const themes: EditorialInsightThemeGroup[] = parsed.slice(0, 8).map((row, index) => {
      const memberLabels = Array.isArray(row.memberLabels)
        ? row.memberLabels.filter((v): v is string => typeof v === 'string')
        : [];
      const title =
        typeof row.title === 'string' && row.title.trim() ? row.title.trim() : `Tema ${index + 1}`;
      const resolved = resolveAiThemeFromBaseline(baseline, title, memberLabels);
      return {
        id: stableInsightThemeId(title, memberLabels),
        title,
        score: resolved.score,
        suggestedAction:
          typeof row.suggestedAction === 'string' && row.suggestedAction.trim()
            ? row.suggestedAction.trim()
            : resolved.suggestedAction,
        relatedPaths: resolved.relatedPaths,
        relatedKeywords: resolved.relatedKeywords,
        readerSignals: resolved.readerSignals,
        groupedBy: 'ai' as const,
      };
    });
    return { themes, aiUsed: true };
  } catch {
    return { themes: baseline, aiUsed: false };
  }
}