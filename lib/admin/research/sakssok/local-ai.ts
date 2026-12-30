import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import {
  SAKSSOK_SUB_SEARCH_IDS,
  type SakssokSubSearch,
} from '@/lib/admin/research/sakssok/schema';
import { expandNorwegianToken } from '@/lib/admin/research/sakssok/norwegian-query';
import { meaningfulQueryTerms } from '@/lib/admin/research/sakssok/query-terms';

export type AnswerLlmFetchOptions = {
  fetchImpl?: typeof fetch;
};
import { normalizeSubSearchQuery, normalizeSubSearchRows } from '@/lib/admin/research/sakssok/sub-search-normalize';
import {
  holderAppearsInSource,
  parseAiArgumentStance,
} from '@/lib/admin/research/sakssok/argument-stance';
import {
  AI_RELEVANCE_BATCH_SIZE,
  mergeAiRelevanceBatchIds,
} from '@/lib/admin/research/sakssok/ai-relevance-merge';
import {
  argumentQuoteDedupeKey,
  isBareTitleArgument,
} from '@/lib/admin/research/sakssok/argument-quote';
import { argumentQuoteAddressesProposition } from '@/lib/admin/research/sakssok/argument-proposition-relevance';
import { propositionAnchoredInSearch } from '@/lib/admin/research/sakssok/proposition-anchor';

export { propositionAnchoredInSearch } from '@/lib/admin/research/sakssok/proposition-anchor';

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
Hver query skal være kort (maks 12 ord), fokusere på problemet, og inkludere kjerneord fra problemstillingen (ikke erstatt dem med generiske etatnavn eller paragrafer alene).`;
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
      return normalizeSubSearchRows(mapped, problemStatement);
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

export type AiRelevanceBatchOutcome =
  | { kind: 'failed' }
  | { kind: 'keep_batch' }
  | { kind: 'none' }
  | { kind: 'selected'; relevantIds: Set<string> };

export async function mergeAiRelevanceBatchFromModelIds(input: {
  batchIds: string[];
  modelIds: string[];
}): Promise<Exclude<AiRelevanceBatchOutcome, { kind: 'failed' }>> {
  const merged = mergeAiRelevanceBatchIds(input);
  switch (merged.kind) {
    case 'keep_batch':
      return { kind: 'keep_batch' };
    case 'none':
      return { kind: 'none' };
    case 'selected':
      return { kind: 'selected', relevantIds: merged.relevantIds };
    default: {
      const _never: never = merged;
      return _never;
    }
  }
}

async function filterHitBatchByLocalAi(input: {
  problemStatement: string;
  hits: Array<{ id: string; title: string; excerpt: string }>;
}): Promise<AiRelevanceBatchOutcome> {
  const lines = input.hits.map(
    (h, i) =>
      `${i + 1}. Tittel: ${h.title.slice(0, 160)}\n   ${h.excerpt.replace(/\s+/g, ' ').slice(0, 240)}`,
  );
  const prompt = `Problem: «${input.problemStatement.slice(0, 280)}»
Velg kilder som tydelig handler om problemstillingen (ikke bare deler ett ord som «biler» eller «EU»).
Svar KUN med JSON: {"relevant_ids": ["1","3"]} — bruk kun tallene fra listen (1–${input.hits.length}), ikke andre id-er.
Kilder:
${lines.join('\n')}`;
  try {
    const raw = await generateWithAnswerLlm(prompt, { timeoutMs: 45_000, formatJson: true });
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return { kind: 'failed' };
    const parsed = JSON.parse(jsonMatch[0]) as { relevant_ids?: unknown };
    if (!Array.isArray(parsed.relevant_ids)) return { kind: 'failed' };
    const modelIds: string[] = [];
    for (const entry of parsed.relevant_ids) {
      if (typeof entry === 'number' && Number.isFinite(entry)) {
        modelIds.push(String(Math.trunc(entry)));
        continue;
      }
      if (typeof entry === 'string' && entry.trim()) modelIds.push(entry.trim());
    }
    return await mergeAiRelevanceBatchFromModelIds({
      batchIds: input.hits.map((h) => h.id),
      modelIds,
    });
  } catch {
    return { kind: 'failed' };
  }
}

function strictIdsInBatch(batchIds: string[], strictDeterministicIds: Set<string>): string[] {
  return batchIds.filter((id) => strictDeterministicIds.has(id));
}

/** Slår batch-utfall inn i relevante id-er med streng deterministisk fallback. */
export function applyAiRelevanceBatchOutcome(input: {
  batchIds: string[];
  strictDeterministicIds: Set<string>;
  outcome: AiRelevanceBatchOutcome;
}): string[] {
  const strictInBatch = strictIdsInBatch(input.batchIds, input.strictDeterministicIds);
  if (
    input.outcome.kind === 'failed' ||
    input.outcome.kind === 'keep_batch' ||
    input.outcome.kind === 'none'
  ) {
    return strictInBatch;
  }
  if (input.outcome.kind === 'selected') {
    const out = new Set<string>(strictInBatch);
    for (const id of input.outcome.relevantIds) out.add(id);
    return [...out];
  }
  const _never: never = input.outcome;
  return _never;
}

export async function filterHitsByLocalAiRelevance(input: {
  problemStatement: string;
  hits: Array<{ id: string; title: string; excerpt: string }>;
  /** Strenge emnetreff — beholdes alltid ved vellykket AI; eneste fallback ved feil bolker. */
  strictDeterministicIds: Set<string>;
}): Promise<AiHitRelevanceResult> {
  if (!isAnswerLlmConfigured()) return { kind: 'unconfigured' };
  if (input.hits.length === 0) return { kind: 'ok', relevantIds: new Set() };

  return withSerializedAi(async () => {
    const relevantIds = new Set<string>();
    for (let i = 0; i < input.hits.length; i += AI_RELEVANCE_BATCH_SIZE) {
      const batch = input.hits.slice(i, i + AI_RELEVANCE_BATCH_SIZE);
      const batchIds = batch.map((h) => h.id);
      const batchResult = await filterHitBatchByLocalAi({
        problemStatement: input.problemStatement,
        hits: batch,
      });
      for (const id of applyAiRelevanceBatchOutcome({
        batchIds,
        strictDeterministicIds: input.strictDeterministicIds,
        outcome: batchResult,
      })) {
        relevantIds.add(id);
      }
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
  options: {
    title?: string;
    argumentProposition?: string;
    problemStatement?: string;
  } = {},
): ExtractedSourceArgument[] {
  const out: ExtractedSourceArgument[] = [];
  const seen = new Set<string>();
  const title = options.title ?? '';
  const proposition = options.argumentProposition?.trim() ?? '';
  const problemStatement = options.problemStatement?.trim() ?? '';
  for (const row of rows) {
    const quote = typeof row.quote === 'string' ? row.quote.trim() : '';
    if (!quote || quote.length < 25) continue;
    if (isBareTitleArgument(quote, title, source)) continue;
    if (!quoteInSource(quote, source)) continue;
    if (
      proposition &&
      !argumentQuoteAddressesProposition({
        quote,
        argumentProposition: proposition,
        problemStatement: problemStatement || proposition,
      })
    ) {
      continue;
    }
    const dedupeKey = argumentQuoteDedupeKey(quote);
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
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

const SEARCH_QUESTION_LEAD_RE =
  /^(bør|skal|burde|er|kan|vil|må|har|hvor|hva|hvem|når|hvordan)\b/iu;

/** Søket er allerede formulert som spørsmål — bruk det direkte som proposisjon. */
export function isSearchAlreadyAQuestion(problemStatement: string): boolean {
  const trimmed = problemStatement.trim();
  if (!trimmed) return false;
  if (trimmed.endsWith('?')) return true;
  const core = trimmed.replace(/[.!]+$/u, '').trim();
  return SEARCH_QUESTION_LEAD_RE.test(core);
}

/** Bevarer egennavn og akronymer (Tesla, EU) i «for eller mot»-fraser. */
export function preserveTopicPhraseForForOrMot(topic: string): string {
  const core = topic.trim().replace(/[.?!]+$/u, '').trim();
  if (!core) return core;
  const firstWord = core.split(/\s+/)[0] ?? '';
  const firstSegment = firstWord.split('-')[0] ?? firstWord;
  if (/^[A-ZÆØÅ]{2,}$/.test(firstSegment)) return core;
  if (/^[A-ZÆØÅ][a-zæøå\u0300-\u036f]/.test(firstWord)) return core;
  return core.charAt(0).toLowerCase() + core.slice(1);
}

export function fallbackArgumentProposition(problemStatement: string): string {
  const trimmed = problemStatement.trim();
  if (!trimmed) return 'Hva bør politikerne gjøre?';
  if (isSearchAlreadyAQuestion(trimmed)) {
    return trimmed.endsWith('?') ? trimmed : `${trimmed.replace(/[.!]+$/u, '')}?`;
  }
  const core = trimmed.replace(/[.?!]+$/u, '').trim();
  const topic = preserveTopicPhraseForForOrMot(core);
  if (core.length <= 72) {
    return `Er du for eller mot ${topic}?`;
  }
  return `For eller mot: ${core}?`;
}

export async function proposeArgumentPropositionWithLocalAi(input: {
  problemStatement: string;
  sourceTitles: string[];
}): Promise<string | null> {
  if (!isAnswerLlmConfigured()) return null;
  const titles = input.sourceTitles.slice(0, 8).map((t) => t.slice(0, 120));
  return withSerializedAi(async () => {
    const prompt = `Formuler ÉTT kort ja/nei-spørsmål på bokmål (maks 110 tegn) som argumenter for/mot kan vurderes mot.
Spørsmålet skal være nøytralt og dekke brukerens søketema — ikke snevre inn til ett delaspekt fra en enkelt kildetittel (f.eks. ikke «tunge lastebiler» når brukeren skrev «bompenger»).
Ikke legg til nye premisser, løsninger eller detaljer som ikke finnes i søket.
Bruk «bør …?» der det passer. Ikke finn på egen policy utover temaet.

Søket: «${input.problemStatement.slice(0, 280)}»
Kildetitler: ${titles.map((t) => `«${t}»`).join('; ') || '(ingen)'}

Svar KUN med JSON: {"proposition": "..."}`;
    try {
      const raw = await generateWithAnswerLlm(prompt, { timeoutMs: 25_000, formatJson: true });
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return null;
      const parsed = JSON.parse(jsonMatch[0]) as { proposition?: string };
      const p = typeof parsed.proposition === 'string' ? parsed.proposition.trim() : '';
      if (p.length < 12 || p.length > 160) return null;
      const withQ = p.endsWith('?') ? p : `${p}?`;
      return propositionAnchoredInSearch(withQ, input.problemStatement) ? withQ : null;
    } catch {
      return null;
    }
  });
}

export function applyArgumentVerificationItems(
  argumentsList: ExtractedSourceArgument[],
  items: Array<{ n: number; stance: 'for' | 'against' | 'drop' }>,
  sourceText: string,
): ExtractedSourceArgument[] {
  const stanceByN = new Map<number, 'for' | 'against' | 'drop'>();
  for (const item of items) {
    if (item.n < 1 || item.n > argumentsList.length) continue;
    stanceByN.set(item.n, item.stance);
  }
  const out: ExtractedSourceArgument[] = [];
  argumentsList.forEach((arg, idx) => {
    const verdict = stanceByN.get(idx + 1);
    if (verdict === 'for' || verdict === 'against') {
      if (quoteInSource(arg.quote, sourceText)) out.push({ ...arg, stance: verdict });
    }
  });
  return out;
}

export async function verifyExtractedArgumentsWithLocalAi(input: {
  proposition: string;
  title: string;
  sourceText: string;
  arguments: ExtractedSourceArgument[];
  llm?: AnswerLlmFetchOptions;
}): Promise<ExtractedSourceArgument[]> {
  if (!isAnswerLlmConfigured() || input.arguments.length === 0) return input.arguments;
  const source = input.sourceText.trim().slice(0, 12_000);
  return withSerializedAi(async () => {
    const lines = input.arguments.map(
      (arg, i) =>
        `${i + 1}. [${arg.stance}] ${arg.quote.slice(0, 280)}${arg.holder ? ` (${arg.holder})` : ''}`,
    );
    const prompt = `Spørsmål: «${input.proposition.slice(0, 180)}»
Kilde: ${input.title.slice(0, 120)}

Vurder hvert sitat: Er det et faktisk argument om spørsmålet (ikke bare beskrivelse/teknisk forklaring/fakta)?
Klassifiser stance relativt til spørsmålet: "for" (støtter ja-svar), "against" (støtter nei-svar), "drop" (uklar eller irrelevant).

Svar KUN med JSON:
{"items":[{"n":1,"stance":"for"|"against"|"drop"}]}

Sitater:
${lines.join('\n')}`;
    try {
      const raw = await generateWithAnswerLlm(prompt, {
        timeoutMs: 35_000,
        formatJson: true,
        fetchImpl: input.llm?.fetchImpl,
      });
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return input.arguments;
      const parsed = JSON.parse(jsonMatch[0]) as {
        items?: Array<{ n?: number; stance?: string }>;
      };
      if (!Array.isArray(parsed.items)) return input.arguments;
      const normalized: Array<{ n: number; stance: 'for' | 'against' | 'drop' }> = [];
      for (const item of parsed.items) {
        const n = typeof item.n === 'number' ? item.n : Number(item.n);
        if (!Number.isFinite(n) || n < 1 || n > input.arguments.length) continue;
        const s = (item.stance ?? '').toString().trim().toLowerCase();
        if (s === 'for' || s === 'against' || s === 'drop') {
          normalized.push({ n, stance: s });
        }
      }
      return applyArgumentVerificationItems(input.arguments, normalized, source);
    } catch {
      return input.arguments;
    }
  });
}

async function extractArgumentRowsFromSourceWithLocalAi(
  input: {
    problemStatement: string;
    argumentProposition: string;
    title: string;
    sourceText: string;
  },
  llm: AnswerLlmFetchOptions = {},
): Promise<ExtractedSourceArgument[] | 'failed'> {
  const source = input.sourceText.trim().slice(0, 12_000);
  return withSerializedAi(async () => {
    const prompt = `Spørsmål å vurdere argumenter mot: «${input.argumentProposition.slice(0, 200)}»
(Bakgrunn: ${input.problemStatement.slice(0, 160)})
Tittel: ${input.title.slice(0, 180)}

Finn konkrete argumenter FOR og MOT spørsmålet i teksten. Hvert argument må være EKSAKT sitat (1–2 setninger) kopiert ordrett fra teksten.
Argumentene må direkte gjelde spørsmålet — ikke generelle omtaler av nærliggende tema (f.eks. generell førerstøtte når spørsmålet er godkjenning av Tesla FSD, eller veinedbygging når spørsmålet er bompenger).
Ikke bruk dokumenttittelen eller overskrifter som argument. Ikke ta med rene fakta, tidslinjer, tekniske presiseringer eller beskrivelser uten normativt innhold.

Svar KUN med JSON:
{"arguments": [{"quote":"...", "stance":"for"|"against", "holder":"navn eller parti om kjent"}]}

Kildetekst:
${source}`;
    try {
      const raw = await generateWithAnswerLlm(prompt, {
        timeoutMs: 55_000,
        formatJson: true,
        fetchImpl: llm.fetchImpl,
      });
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return 'failed';
      const parsed = JSON.parse(jsonMatch[0]) as {
        arguments?: Array<{ quote?: string; stance?: string; holder?: string }>;
      };
      if (!Array.isArray(parsed.arguments)) return 'failed';
      return buildExtractedArgumentsFromLlmRows(parsed.arguments, source, {
        title: input.title,
        argumentProposition: input.argumentProposition,
        problemStatement: input.problemStatement,
      });
    } catch {
      return 'failed';
    }
  });
}

export async function extractArgumentsFromSourceWithLocalAi(
  input: {
    problemStatement: string;
    argumentProposition: string;
    title: string;
    sourceText: string;
  },
  llm: AnswerLlmFetchOptions = {},
): Promise<SourceArgumentsExtraction> {
  if (!isAnswerLlmConfigured()) return { kind: 'unconfigured' };
  const source = input.sourceText.trim().slice(0, 12_000);
  if (source.length < 80) return { kind: 'ok', arguments: [] };

  const firstPass = await extractArgumentRowsFromSourceWithLocalAi(input, llm);
  if (firstPass === 'failed') return { kind: 'failed' };
  if (firstPass.length === 0) return { kind: 'ok', arguments: [] };

  const verified = await verifyExtractedArgumentsWithLocalAi({
    proposition: input.argumentProposition,
    title: input.title,
    sourceText: source,
    arguments: firstPass,
    llm,
  });
  return { kind: 'ok', arguments: verified };
}

/** Én retry ved `failed` — brukes fra dossier-builder. */
export async function extractArgumentsFromSourceWithRetry(
  input: Parameters<typeof extractArgumentsFromSourceWithLocalAi>[0],
  llm: AnswerLlmFetchOptions = {},
): Promise<SourceArgumentsExtraction> {
  const first = await extractArgumentsFromSourceWithLocalAi(input, llm);
  if (first.kind !== 'failed') return first;
  return extractArgumentsFromSourceWithLocalAi(input, llm);
}

function verifiedArgumentsPhrase(count: number, direction: 'for' | 'mot'): string {
  if (count === 1) return `1 verifisert argument ${direction}`;
  return `${count} verifiserte argumenter ${direction}`;
}

function verifiedStatementsPhrase(count: number): string {
  if (count === 1) return '1 verifisert utsagn';
  return `${count} verifiserte utsagn`;
}

export function buildStatusSummaryFromArgumentBalance(input: {
  problemStatement: string;
  argumentsFor: number;
  argumentsAgainst: number;
  verifiedCount: number;
  sourceCount: number;
}): string {
  const topic = input.problemStatement.trim();
  const forN = input.argumentsFor;
  const againstN = input.argumentsAgainst;
  if (forN > 0 && againstN > 0) {
    return `Kildene viser ulike syn på «${topic}» (${verifiedArgumentsPhrase(forN, 'for')} og ${verifiedArgumentsPhrase(againstN, 'mot')}).`;
  }
  if (forN > 0 && againstN === 0) {
    return `Kildene underbygger hovedsakelig syn som taler for «${topic}» (${verifiedArgumentsPhrase(forN, 'for')}; ingen mot i mappen).`;
  }
  if (againstN > 0 && forN === 0) {
    return `Kildene underbygger hovedsakelig syn som taler mot «${topic}» (${verifiedArgumentsPhrase(againstN, 'mot')}; ingen for i mappen).`;
  }
  return `Kilder om «${topic}» gir ${verifiedStatementsPhrase(input.verifiedCount)} fra ${input.sourceCount} relevante kilder — sjekk lovutdrag og lenker før publisering.`;
}

export async function writeStatusSummaryWithLocalAi(input: {
  problemStatement: string;
  verifiedCount: number;
  sourceCount: number;
  sourceHaystacks: string[];
  argumentsFor?: number;
  argumentsAgainst?: number;
}): Promise<string | null> {
  if (!isAnswerLlmConfigured()) return null;
  return withSerializedAi(async () => {
    const forN = input.argumentsFor ?? 0;
    const againstN = input.argumentsAgainst ?? 0;
    const prompt = `Skriv én kort setning på bokmål (maks 220 tegn) som oppsummerer et sakssøk.
Ikke bruk ordet «Søksmålet» eller «søksmålet». Start heller med hva kildene viser om problemet.
Når det finnes både argumenter for og mot, skal setningen gjenspeile begge sider — ikke bare én kant.
Ikke tolk lovtekst. Ikke skriv «AI». Bare faktapresis status.
Problem: ${input.problemStatement.slice(0, 200)}
Verifiserte påstander: ${input.verifiedCount}. Unike kilder: ${input.sourceCount}.
Argumenter for: ${forN}. Argumenter mot: ${againstN}.`;
    try {
      const text = (await generateWithAnswerLlm(prompt, { timeoutMs: 35_000 })).trim();
      if (text.length < 20) return null;
      const clipped = text.slice(0, 260);
      const grounded = validateStatusSummaryAgainstSources({
        summary: clipped,
        verifiedCount: input.verifiedCount,
        sourceCount: input.sourceCount,
        sourceHaystacks: input.sourceHaystacks,
      });
      if (forN > 0 && againstN > 0) return null;
      return grounded ? clipped : null;
    } catch {
      return null;
    }
  });
}