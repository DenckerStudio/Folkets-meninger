import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import {
  SAKSSOK_SUB_SEARCH_IDS,
  type SakssokSubSearch,
} from '@/lib/admin/research/sakssok/schema';
import { deterministicRelatedTerms } from '@/lib/admin/research/sakssok/norwegian-query';
import { meaningfulQueryTerms } from '@/lib/admin/research/sakssok/query-terms';

let aiChain: Promise<void> = Promise.resolve();

function withSerializedAi<T>(fn: () => Promise<T>): Promise<T> {
  const next = aiChain.then(fn);
  aiChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

export type SourceStance = 'for' | 'against' | 'neutral';

export async function proposeSubSearchesWithLocalAi(
  problemStatement: string,
): Promise<SakssokSubSearch[] | null> {
  if (!isAnswerLlmConfigured()) return null;
  return withSerializedAi(async () => {
    const prompt = `Du er research-assistent for norske saker. Problem: «${problemStatement.slice(0, 400)}».
Returner KUN gyldig JSON: en array med nøyaktig 5 objekter { "id": "...", "query": "...", "enabled": true }.
id må være: gjeldende_rett, myndighet, stortinget, eu_eos, argumenter.
Hver query skal være kort (maks 12 ord) og fokusere på problemet — ikke legg til generiske ord som «lov», «argumenter», «regjeringen» med mindre de er sentrale.`;
    try {
      const raw = await generateWithAnswerLlm(prompt, { timeoutMs: 45_000 });
      const jsonMatch = raw.match(/\[[\s\S]*\]/);
      if (!jsonMatch) return null;
      const parsed = JSON.parse(jsonMatch[0]) as Array<{
        id?: string;
        query?: string;
        enabled?: boolean;
      }>;
      const ids = new Set(['gjeldende_rett', 'myndighet', 'stortinget', 'eu_eos', 'argumenter']);
      const rows = parsed.filter((row) => row.id && ids.has(row.id) && row.query?.trim());
      if (rows.length < 5) return null;
      const merged = SAKSSOK_SUB_SEARCH_IDS.map((id) => {
        const found = rows.find((r) => r.id === id);
        if (!found?.query?.trim()) return null;
        return found;
      });
      if (merged.some((r) => r === null)) return null;
      return (merged as NonNullable<(typeof merged)[number]>[]).map((row) => ({
        id: row.id as SakssokSubSearch['id'],
        label:
          row.id === 'gjeldende_rett'
            ? 'Gjeldende lov og forskrift'
            : row.id === 'myndighet'
              ? 'Myndighetenes holdning'
              : row.id === 'stortinget'
                ? 'Stortinget (saker, høringer, spørsmål)'
                : row.id === 'eu_eos'
                  ? 'EU/EØS'
                  : 'Argumenter for og mot',
        query: row.query!.trim().slice(0, 200),
        enabled: row.enabled !== false,
        status: 'pending' as const,
      }));
    } catch {
      return null;
    }
  });
}

export async function classifySourceStanceWithLocalAi(input: {
  problemStatement: string;
  title: string;
  excerpt: string;
}): Promise<SourceStance | null> {
  if (!isAnswerLlmConfigured()) return null;
  return withSerializedAi(async () => {
    const prompt = `Klassifiser kilden som "for", "against" eller "neutral" i forhold til problemet. Svar KUN med ett ord.
Problem: ${input.problemStatement.slice(0, 200)}
Tittel: ${input.title.slice(0, 200)}
Utdrag: ${input.excerpt.slice(0, 500)}`;
    try {
      const raw = (await generateWithAnswerLlm(prompt, { timeoutMs: 25_000 })).trim().toLowerCase();
      const head = raw.split(/\s+/)[0] ?? '';
      if (head === 'for') return 'for';
      if (raw.startsWith('against') || raw.startsWith('mot')) return 'against';
      if (raw.startsWith('neutral')) return 'neutral';
      return null;
    } catch {
      return null;
    }
  });
}

export async function proposeQueryExpansionWithLocalAi(
  problemStatement: string,
): Promise<string[] | null> {
  if (!isAnswerLlmConfigured()) return null;
  return withSerializedAi(async () => {
    const prompt = `Problem: «${problemStatement.slice(0, 300)}».
Returner KUN gyldig JSON: en array med 3–8 norske søkeord eller korte fraser (synonymer, bøyningsformer, beslektede termer). Ingen forklaring.`;
    try {
      const raw = await generateWithAnswerLlm(prompt, { timeoutMs: 20_000 });
      const jsonMatch = raw.match(/\[[\s\S]*\]/);
      if (!jsonMatch) return null;
      const parsed = JSON.parse(jsonMatch[0]) as unknown;
      if (!Array.isArray(parsed)) return null;
      const terms = parsed
        .map((v) => (typeof v === 'string' ? v.trim().toLowerCase() : ''))
        .filter((t) => t.length >= 3 && t.length <= 40);
      return terms.length >= 2 ? terms.slice(0, 10) : null;
    } catch {
      return null;
    }
  });
}

export function deterministicQueryExpansion(problemStatement: string): string[] {
  const base = meaningfulQueryTerms(problemStatement);
  return deterministicRelatedTerms(base);
}

export function validateStatusSummaryAgainstCounts(
  summary: string,
  verifiedCount: number,
  sourceCount: number,
): boolean {
  const digits = summary.match(/\d+/g)?.map((d) => Number(d)) ?? [];
  if (digits.length === 0) return summary.length >= 20;
  return digits.some((d) => d === verifiedCount || d === sourceCount);
}

export async function writeStatusSummaryWithLocalAi(input: {
  problemStatement: string;
  verifiedCount: number;
  sourceCount: number;
}): Promise<string | null> {
  if (!isAnswerLlmConfigured()) return null;
  return withSerializedAi(async () => {
    const prompt = `Skriv én kort setning på bokmål (maks 220 tegn) som oppsummerer et sakssøk.
Ikke tolk lovtekst. Ikke skriv «AI». Bare faktapresis status.
Problem: ${input.problemStatement.slice(0, 200)}
Verifiserte påstander: ${input.verifiedCount}. Unike kilder: ${input.sourceCount}.`;
    try {
      const text = (await generateWithAnswerLlm(prompt, { timeoutMs: 35_000 })).trim();
      if (text.length < 20) return null;
      const clipped = text.slice(0, 260);
      return validateStatusSummaryAgainstCounts(
        clipped,
        input.verifiedCount,
        input.sourceCount,
      )
        ? clipped
        : null;
    } catch {
      return null;
    }
  });
}