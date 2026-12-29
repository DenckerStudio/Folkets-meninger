import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import {
  SAKSSOK_SUB_SEARCH_IDS,
  type SakssokSubSearch,
} from '@/lib/admin/research/sakssok/schema';
import { expandNorwegianToken } from '@/lib/admin/research/sakssok/norwegian-query';
import { meaningfulQueryTerms } from '@/lib/admin/research/sakssok/query-terms';
import { normalizeSubSearchQuery, normalizeSubSearchRows } from '@/lib/admin/research/sakssok/sub-search-normalize';
import {
  holderAppearsInSource,
  parseAiArgumentStance,
} from '@/lib/admin/research/sakssok/argument-stance';
import {
  AI_RELEVANCE_BATCH_SIZE,
  mergeAiRelevanceBatchIds,
} from '@/lib/admin/research/sakssok/ai-relevance-merge';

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
      const mapped = (merged as NonNullable<(typeof merged)[number]>[]).map((row) => ({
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
        query: normalizeSubSearchQuery(row.query!),
        enabled: row.enabled !== false,
        status: 'pending' as const,
      }));
      return normalizeSubSearchRows(mapped);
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

export type LegalSearchHints = {
  norwegianTerms: string[];
  lawTitles: string[];
  englishTerms: string[];
};

export async function proposeLegalSearchHintsWithLocalAi(
  problemStatement: string,
): Promise<LegalSearchHints | null> {
  if (!isAnswerLlmConfigured()) return null;
  return withSerializedAi(async () => {
    const prompt = `Problem: «${problemStatement.slice(0, 320)}».
Returner KUN gyldig JSON: {
  "norwegianTerms": ["3-6 norske juridiske søkeord eller korte fraser. Når problemstillingen bruker dagligspråk, merkenavn eller forkortelser, inkluder offisielle begreper slik de står i norsk lovgivning (uten å gjette ett bestemt lovkapittel)."],
  "lawTitles": ["0-4 korrekte titler på norsk lov eller forskrift, f.eks. Lov om folketrygd (folketrygdloven) eller Forskrift om …"],
  "englishTerms": ["1-3 engelske ord for EU/EØS-rettsakter, f.eks. type approval"]
}
Ingen forklaring.`;
    try {
      const raw = await generateWithAnswerLlm(prompt, { timeoutMs: 40_000 });
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return null;
      const parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>;
      const pick = (key: string): string[] => {
        const val = parsed[key];
        if (!Array.isArray(val)) return [];
        return val
          .map((v) => (typeof v === 'string' ? v.trim().toLowerCase() : ''))
          .filter((t) => t.length >= 3 && t.length <= 100)
          .slice(0, 8);
      };
      return {
        norwegianTerms: pick('norwegianTerms'),
        lawTitles: pick('lawTitles'),
        englishTerms: pick('englishTerms'),
      };
    } catch {
      return null;
    }
  });
}

export type SakssokRerankCandidate = {
  id: string;
  title: string;
  excerpt: string;
  sourceType: 'lovdata' | 'news';
};

/** Optional relevance rerank; deterministic order remains fallback. */
export async function rerankSakssokCandidatesWithLocalAi(input: {
  problemStatement: string;
  candidates: SakssokRerankCandidate[];
}): Promise<string[] | null> {
  if (!isAnswerLlmConfigured() || input.candidates.length < 2) return null;
  const slice = input.candidates.slice(0, 24);
  return withSerializedAi(async () => {
    const lines = slice.map(
      (c, i) =>
        `${i + 1}. [${c.sourceType}] ${c.title}\n   ${c.excerpt.replace(/\s+/g, ' ').slice(0, 220)}`,
    );
    const prompt = `Problem: «${input.problemStatement.slice(0, 280)}»
Sorter kandidatene etter relevans for problemstillingen (mest relevant først). Ikke tolke eller forklare lovtekst.
Svar KUN med JSON-array av tall fra listen (f.eks. [3,1,5]).
${lines.join('\n')}`;
    try {
      const raw = await generateWithAnswerLlm(prompt, { timeoutMs: 25_000 });
      const jsonMatch = raw.match(/\[[\s\S]*?\]/);
      if (!jsonMatch) return null;
      const order = JSON.parse(jsonMatch[0]) as unknown;
      if (!Array.isArray(order)) return null;
      const ids: string[] = [];
      for (const entry of order) {
        const n = typeof entry === 'number' ? entry : Number(entry);
        if (!Number.isFinite(n) || n < 1 || n > slice.length) continue;
        const picked = slice[n - 1]!;
        if (!ids.includes(picked.id)) ids.push(picked.id);
      }
      for (const candidate of slice) {
        if (!ids.includes(candidate.id)) ids.push(candidate.id);
      }
      return ids.length > 0 ? ids : null;
    } catch {
      return null;
    }
  });
}

export function deterministicQueryExpansion(
  problemStatement: string,
  corpusVocabulary?: Set<string>,
): string[] {
  const out = new Set<string>();
  for (const token of meaningfulQueryTerms(problemStatement)) {
    for (const v of expandNorwegianToken(token, { corpusVocabulary })) {
      if (v.length >= 5 || v === token.toLowerCase()) out.add(v);
    }
  }
  return [...out].slice(0, 12);
}

export function validateStatusSummaryAgainstSources(input: {
  summary: string;
  verifiedCount: number;
  sourceCount: number;
  sourceHaystacks: string[];
}): boolean {
  const summary = input.summary.trim();
  if (summary.length < 20) return false;
  if (/\bsøksmålet\b/i.test(summary)) return false;
  const hay = input.sourceHaystacks.join('\n').toLowerCase();
  const numbers = summary.match(/\d+/g) ?? [];
  for (const num of numbers) {
    const n = Number(num);
    if (n !== input.verifiedCount && n !== input.sourceCount && !hay.includes(num)) {
      return false;
    }
  }
  const dates = summary.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
  for (const date of dates) {
    if (!hay.includes(date)) return false;
  }
  const names = summary.match(/\b([A-ZÆØÅ][a-zæøå]+(?:\s+[A-ZÆØÅ][a-zæøå]+)+)\b/g) ?? [];
  for (const name of names) {
    if (!hay.includes(name.toLowerCase())) return false;
  }
  const words = summary
    .toLowerCase()
    .split(/[^a-zæøå0-9]+/i)
    .filter((w) => w.length >= 5);
  const grounded = words.filter((w) => hay.includes(w));
  return grounded.length >= Math.min(3, Math.ceil(words.length * 0.35));
}

export async function proposeEurLexSearchQueryWithLocalAi(
  problemStatement: string,
): Promise<string | null> {
  if (!isAnswerLlmConfigured()) return null;
  return withSerializedAi(async () => {
    const prompt = `Problem: «${problemStatement.slice(0, 320)}».
Returner KUN gyldig JSON: {"query": "2-4 engelske søkeord for EUR-Lex fulltekstsøk i EU-rettsakter"}.
Eksempel: automated driving type approval. Ingen forklaring.`;
    try {
      const raw = await generateWithAnswerLlm(prompt, { timeoutMs: 25_000 });
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return null;
      const parsed = JSON.parse(jsonMatch[0]) as { query?: string };
      const q = typeof parsed.query === 'string' ? parsed.query.trim() : '';
      return q.length >= 5 ? q.slice(0, 80) : null;
    } catch {
      return null;
    }
  });
}

export type AiHitRelevanceResult =
  | { kind: 'unconfigured' }
  | { kind: 'failed' }
  | { kind: 'ok'; relevantIds: Set<string> };

async function filterHitBatchByLocalAi(input: {
  problemStatement: string;
  hits: Array<{ id: string; title: string; excerpt: string }>;
}): Promise<Set<string> | 'failed' | 'invalid_only'> {
  const lines = input.hits.map(
    (h, i) =>
      `${i + 1}. id=${h.id}\n   Tittel: ${h.title.slice(0, 160)}\n   ${h.excerpt.replace(/\s+/g, ' ').slice(0, 240)}`,
  );
  const prompt = `Problem: «${input.problemStatement.slice(0, 280)}»
Velg kilder som tydelig handler om problemstillingen (ikke bare deler ett ord som «biler» eller «EU»).
Svar KUN med JSON: {"relevant_ids": ["id1","id2"]} — bruk id-verdiene fra listen.
Kilder:
${lines.join('\n')}`;
  try {
    const raw = await generateWithAnswerLlm(prompt, { timeoutMs: 45_000 });
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return 'failed';
    const parsed = JSON.parse(jsonMatch[0]) as { relevant_ids?: unknown };
    if (!Array.isArray(parsed.relevant_ids)) return 'failed';
    const modelIds: string[] = [];
    for (const entry of parsed.relevant_ids) {
      if (typeof entry === 'string' && entry.trim()) modelIds.push(entry.trim());
    }
    const merged = mergeAiRelevanceBatchIds({
      batchIds: input.hits.map((h) => h.id),
      modelIds,
    });
    if (merged === 'invalid_only') return 'invalid_only';
    return merged;
  } catch {
    return 'failed';
  }
}

export async function filterHitsByLocalAiRelevance(input: {
  problemStatement: string;
  hits: Array<{ id: string; title: string; excerpt: string }>;
}): Promise<AiHitRelevanceResult> {
  if (!isAnswerLlmConfigured()) return { kind: 'unconfigured' };
  if (input.hits.length === 0) return { kind: 'ok', relevantIds: new Set() };

  return withSerializedAi(async () => {
    const relevantIds = new Set<string>();
    for (let i = 0; i < input.hits.length; i += AI_RELEVANCE_BATCH_SIZE) {
      const batch = input.hits.slice(i, i + AI_RELEVANCE_BATCH_SIZE);
      const batchResult = await filterHitBatchByLocalAi({
        problemStatement: input.problemStatement,
        hits: batch,
      });
      if (batchResult === 'failed' || batchResult === 'invalid_only') {
        return { kind: 'failed' } as const;
      }
      for (const id of batchResult) relevantIds.add(id);
    }
    return { kind: 'ok', relevantIds } as const;
  });
}

export type ExtractedSourceArgument = {
  quote: string;
  stance: 'for' | 'against';
  holder?: string;
};

function quoteInSource(quote: string, sourceText: string): boolean {
  const q = quote.trim();
  if (!q) return false;
  if (sourceText.includes(q)) return true;
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ');
  return norm(sourceText).includes(norm(q));
}

export type SourceArgumentsExtraction =
  | { kind: 'unconfigured' }
  | { kind: 'failed' }
  | { kind: 'ok'; arguments: ExtractedSourceArgument[] };

export function buildExtractedArgumentsFromLlmRows(
  rows: Array<{ quote?: string; stance?: string; holder?: string }>,
  source: string,
): ExtractedSourceArgument[] {
  const out: ExtractedSourceArgument[] = [];
  for (const row of rows) {
    const quote = typeof row.quote === 'string' ? row.quote.trim() : '';
    if (!quote || quote.length < 25) continue;
    if (!quoteInSource(quote, source)) continue;
    const stance = parseAiArgumentStance(typeof row.stance === 'string' ? row.stance : '');
    if (!stance) continue;
    let holder: string | undefined;
    if (typeof row.holder === 'string' && row.holder.trim()) {
      const candidate = row.holder.trim().slice(0, 80);
      if (holderAppearsInSource(candidate, source)) holder = candidate;
    }
    out.push({
      quote: quote.slice(0, 400),
      stance,
      ...(holder ? { holder } : {}),
    });
  }
  return out.slice(0, 6);
}

export async function extractArgumentsFromSourceWithLocalAi(input: {
  problemStatement: string;
  title: string;
  sourceText: string;
}): Promise<SourceArgumentsExtraction> {
  if (!isAnswerLlmConfigured()) return { kind: 'unconfigured' };
  const source = input.sourceText.trim().slice(0, 12_000);
  if (source.length < 80) return { kind: 'ok', arguments: [] };
  return withSerializedAi(async () => {
    const prompt = `Du leser en kilde om: «${input.problemStatement.slice(0, 220)}».
Tittel: ${input.title.slice(0, 180)}

Finn konkrete argumenter FOR og MOT i teksten under. Hvert argument må være en EKSAKT sitatstreng kopiert ordrett fra teksten (1-2 setninger). Ikke oppdikt.
Ikke ta med rene fakta/nyhetsmeldinger uten normativt innhold.

Svar KUN med JSON:
{"arguments": [{"quote":"...", "stance":"for"|"against", "holder":"navn eller parti om kjent"}]}

Kildetekst:
${source}`;
    try {
      const raw = await generateWithAnswerLlm(prompt, { timeoutMs: 55_000 });
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return { kind: 'failed' } as const;
      const parsed = JSON.parse(jsonMatch[0]) as {
        arguments?: Array<{ quote?: string; stance?: string; holder?: string }>;
      };
      if (!Array.isArray(parsed.arguments)) return { kind: 'failed' } as const;
      return {
        kind: 'ok',
        arguments: buildExtractedArgumentsFromLlmRows(parsed.arguments, source),
      } as const;
    } catch {
      return { kind: 'failed' } as const;
    }
  });
}

export async function writeStatusSummaryWithLocalAi(input: {
  problemStatement: string;
  verifiedCount: number;
  sourceCount: number;
  sourceHaystacks: string[];
}): Promise<string | null> {
  if (!isAnswerLlmConfigured()) return null;
  return withSerializedAi(async () => {
    const prompt = `Skriv én kort setning på bokmål (maks 220 tegn) som oppsummerer et sakssøk.
Ikke bruk ordet «Søksmålet» eller «søksmålet». Start heller med hva kildene viser om problemet.
Ikke tolk lovtekst. Ikke skriv «AI». Bare faktapresis status.
Problem: ${input.problemStatement.slice(0, 200)}
Verifiserte påstander: ${input.verifiedCount}. Unike kilder: ${input.sourceCount}.`;
    try {
      const text = (await generateWithAnswerLlm(prompt, { timeoutMs: 35_000 })).trim();
      if (text.length < 20) return null;
      const clipped = text.slice(0, 260);
      return validateStatusSummaryAgainstSources({
        summary: clipped,
        verifiedCount: input.verifiedCount,
        sourceCount: input.sourceCount,
        sourceHaystacks: input.sourceHaystacks,
      })
        ? clipped
        : null;
    } catch {
      return null;
    }
  });
}