import 'server-only';

import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import type { OppfangetRow } from '@/lib/admin/oppfanget/types';

export type OppfangetRelevanceScore = {
  relevanceScore: number;
  freshnessScore: number;
  rationale: string;
  aiUsed: boolean;
};

function clamp(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function rowLastSeenMs(row: OppfangetRow): number {
  return Date.parse(row.lastSeenAt);
}

function rowDisplayStatus(row: OppfangetRow): string {
  if ('displayStatus' in row) return row.displayStatus;
  return 'oppfanget';
}

export function scoreOppfangetRowDeterministic(row: OppfangetRow, now = Date.now()): OppfangetRelevanceScore {
  const updatedMs = rowLastSeenMs(row);
  const ageDays = Number.isNaN(updatedMs)
    ? 120
    : Math.max(0, (now - updatedMs) / 86_400_000);
  const freshnessScore = clamp(100 - ageDays);
  const signalBoost = row.rowKind === 'reddit' ? 6 : 0;
  const relevanceScore = clamp(
    freshnessScore * 0.7 + signalBoost + (rowDisplayStatus(row) === 'oppfanget' ? 12 : 0),
  );
  return {
    relevanceScore,
    freshnessScore,
    rationale: `Sist oppdatert for ${Math.round(ageDays)} d siden.`,
    aiUsed: false,
  };
}

export async function rankOppfangetRowsByRelevance(
  rows: OppfangetRow[],
  options?: { skipAi?: boolean },
): Promise<Array<OppfangetRow & OppfangetRelevanceScore>> {
  const scored = rows.map((row) => ({
  row,
  ...scoreOppfangetRowDeterministic(row),
  }));

  scored.sort(
    (a, b) =>
      b.relevanceScore - a.relevanceScore ||
      rowLastSeenMs(b.row) - rowLastSeenMs(a.row),
  );

  if (options?.skipAi || !isAnswerLlmConfigured() || scored.length < 3) {
    return scored.map(({ row, relevanceScore, freshnessScore, rationale, aiUsed }) => ({
      ...row,
      relevanceScore,
      freshnessScore,
      rationale,
      aiUsed,
    }));
  }

  const top = scored.slice(0, 12);
  const prompt = [
    'Du er research-redaktør for Folkets Meninger.',
    'Prioriter temaer etter relevans og ferskhet (JSON-liste med { "id", "relevanceScore", "rationale" }).',
    'Ikke nevn Reddit som kilde, og ikke bruk brukernavn.',
    ...top.map(
      (entry, index) =>
        `${index + 1}. id=${entry.row.id} tittel=${entry.row.title} status=${rowDisplayStatus(entry.row)} kind=${entry.row.rowKind ?? 'cluster'}`,
    ),
  ].join('\n');

  try {
    const raw = await generateWithAnswerLlm(prompt, { timeoutMs: 9_000 });
    const start = raw.indexOf('[');
    const end = raw.lastIndexOf(']');
    if (start < 0 || end <= start) {
      return scored.map(({ row, relevanceScore, freshnessScore, rationale, aiUsed }) => ({
        ...row,
        relevanceScore,
        freshnessScore,
        rationale,
        aiUsed,
      }));
    }
    const parsed = JSON.parse(raw.slice(start, end + 1)) as Array<{
      id?: unknown;
      relevanceScore?: unknown;
      rationale?: unknown;
    }>;
    const byId = new Map<string, { relevanceScore: number; rationale: string }>();
    for (const item of parsed) {
      if (typeof item.id !== 'string') continue;
      const score =
        typeof item.relevanceScore === 'number' ? clamp(item.relevanceScore) : undefined;
      const rationale =
        typeof item.rationale === 'string' ? item.rationale.slice(0, 240) : undefined;
      if (score === undefined) continue;
      byId.set(item.id, { relevanceScore: score, rationale: rationale ?? 'AI-prioritert.' });
    }

    const withAi = scored.map(({ row, relevanceScore, freshnessScore, rationale, aiUsed }) => {
      const ai = byId.get(row.id);
      if (!ai) {
        return { ...row, relevanceScore, freshnessScore, rationale, aiUsed };
      }
      return {
        ...row,
        relevanceScore: ai.relevanceScore,
        freshnessScore,
        rationale: ai.rationale,
        aiUsed: true,
      };
    });
    withAi.sort(
      (a, b) =>
        (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0) ||
        rowLastSeenMs(b) - rowLastSeenMs(a),
    );
    return withAi;
  } catch {
    return scored.map(({ row, relevanceScore, freshnessScore, rationale, aiUsed }) => ({
      ...row,
      relevanceScore,
      freshnessScore,
      rationale,
      aiUsed,
    }));
  }
}