import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import type { SakssokSubSearch } from '@/lib/admin/research/sakssok/schema';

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
      if (rows.length < 3) return null;
      return rows.map((row) => ({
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
      if (raw.startsWith('for')) return 'for';
      if (raw.startsWith('against') || raw.startsWith('mot')) return 'against';
      if (raw.startsWith('neutral')) return 'neutral';
      return null;
    } catch {
      return null;
    }
  });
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
      return text.length >= 20 ? text.slice(0, 260) : null;
    } catch {
      return null;
    }
  });
}