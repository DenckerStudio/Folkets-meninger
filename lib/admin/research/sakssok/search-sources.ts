import { searchStortingetSources } from '@/lib/sources/stortinget-search';
import { meilisearchMultiSearch } from '@/lib/meilisearch/client';
import {
  collectEosRefsWithContext,
  searchEurLexForEosReferences,
} from '@/lib/eurlex/cellar-search';
import {
  englishEurLexFallbackPlan,
  deriveLegalSearchQueries,
  rankLovdataByRelevance,
  searchLovdataForSubSearch,
} from '@/lib/admin/research/sakssok/legal-search-terms';
import {
  proposeEurLexSearchQueryWithLocalAi,
  rerankSakssokCandidatesWithLocalAi,
  type LegalSearchHints,
} from '@/lib/admin/research/sakssok/local-ai';
import {
  meaningfulQueryTerms,
  passesAuthorityRelevance,
  type SakssokRelevanceProfile,
} from '@/lib/admin/research/sakssok/query-terms';
import {
  filterSourceHits,
  isStortingetSubstantivePublicationUrl,
  stortingetPublicationNeedsDeferredRelevance,
} from '@/lib/admin/research/sakssok/hit-relevance';
import { searchStortingetSporsmalHits } from '@/lib/admin/research/sakssok/stortinget-sporsmal-search';
import {
  publicationSearchNeedles,
  searchStortingetPublicationsViaSaker,
} from '@/lib/admin/research/sakssok/stortinget-sak-publication-retrieval';
import { postProcessStortingetEnrichedHits } from '@/lib/admin/research/sakssok/stortinget-body-text';
import { presentSourceHit } from '@/lib/admin/research/sakssok/source-hit-presentation';
import {
  canonicalSakssokSourceUrl,
  pickPreferredDuplicateHit,
} from '@/lib/admin/research/sakssok/source-url-canonical';
import { englishQueriesForDossierFilter } from '@/lib/admin/research/sakssok/english-filter-terms';
import { sakssokLog, sakssokLogTiming } from '@/lib/admin/research/sakssok/run-log';
import {
  fagmedierRowsToHits,
  rankFagmedierForQuery as rankFagmedierRowsForProfile,
} from '@/lib/admin/research/sakssok/fagmedier-hits';
import {
  profileForSubSearch,
  type SakssokJobSearchContext,
  createSakssokJobSearchContext,
} from '@/lib/admin/research/sakssok/search-context';
import type { FagmedierArticleRow } from '@/lib/admin/research/fagmedier/service';
import { loadRssHeadlinesForSakssok } from '@/lib/admin/research/fagmedier/service';
import {
  enrichHitBodyFromFullTextFetch,
  stortingetPublicationHasSubstance,
  type SakssokSourceFetchDiagnostic,
} from '@/lib/admin/research/sakssok/source-fulltext';
import { searchAgencyPagesViaSearxng } from '@/lib/admin/research/sakssok/searxng-supplement';
import type { SakssokSubSearch, SakssokSubSearchId } from '@/lib/admin/research/sakssok/schema';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import { publicAppPathHref } from '@/lib/admin/public-app-link-urls';
import { routes } from '@/lib/routes';
import { getServiceSupabase } from '@/lib/supabase';

function headlineDate(raw: string | null): string | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function stortingetHybridQueries(
  problemStatement: string,
  subQuery: string,
  ctx: SakssokJobSearchContext,
): string[] {
  const core = meaningfulQueryTerms(problemStatement).filter((t) => t.length >= 3);
  const problem = problemStatement.trim();
  const sub = subQuery.trim();
  const expansion = ctx.problemExtraTerms
    .map((t) => t.trim())
    .filter((t) => t.length >= 4);
  const seeds = [problem, sub, ...core, ...expansion];
  const needles = publicationSearchNeedles(
    problemStatement,
    ctx.problemExtraTerms,
    ctx.corpusVocabulary,
  );
  const expansionHybrids = expansion.flatMap((t) => [
    t,
    `${t} innstilling`,
    `${t} representantforslag`,
  ]);
  const extras = [...core, ...needles, ...expansion].flatMap((t) => [
    `${t} innstilling`,
    `${t} representantforslag`,
    `${t} dokument 8`,
    `${t} skriftlig spørsmål`,
    `dokument 15 ${t}`,
  ]);
  const ordered = [
    ...seeds,
    ...expansionHybrids,
    ...extras,
    ...needles,
  ];
  return [...new Set(ordered.map((s) => s.trim()).filter((s) => s.length >= 3))];
}

async function resolveStortingetSporsmalHits(
  ctx: SakssokJobSearchContext,
  problemStatement: string,
  query: string,
): Promise<SakssokSourceHit[]> {
  if (!ctx.stortingetSporsmalHits) {
    ctx.stortingetSporsmalHits = searchStortingetSporsmalHits(problemStatement, query, {
      limit: 8,
    });
  }
  return ctx.stortingetSporsmalHits;
}

const STORTINGET_HYBRID_QUERY_CONCURRENCY = 8;

async function searchStortingetHybridBatched(
  queries: string[],
): Promise<Awaited<ReturnType<typeof searchStortingetSources>>> {
  const hybridBuckets: Awaited<ReturnType<typeof searchStortingetSources>> = [];
  for (let i = 0; i < queries.length; i += STORTINGET_HYBRID_QUERY_CONCURRENCY) {
    const batch = queries.slice(i, i + STORTINGET_HYBRID_QUERY_CONCURRENCY);
    const results = await Promise.all(
      batch.map((q) => searchStortingetSources(q, { limit: 10 })),
    );
    for (const rows of results) hybridBuckets.push(...rows);
  }
  return hybridBuckets;
}

async function searchStortingetBundle(
  query: string,
  profile: SakssokRelevanceProfile,
  problemStatement: string,
  ctx: SakssokJobSearchContext,
): Promise<SakssokSourceHit[]> {
  const queries = stortingetHybridQueries(problemStatement, query, ctx).slice(0, 24);
  const sporsmalPromise = resolveStortingetSporsmalHits(ctx, problemStatement, query);
  const hybridBuckets = await searchStortingetHybridBatched(queries);
  const seedPublicationUrls = [
    ...new Set(
      hybridBuckets
        .map((row) => row.url)
        .filter((url) => isStortingetSubstantivePublicationUrl(url)),
    ),
  ].slice(0, 24);
  const [sporsmal, sakPublications] = await Promise.all([
    sporsmalPromise,
    searchStortingetPublicationsViaSaker({
      problemStatement,
      extraTerms: ctx.problemExtraTerms,
      corpusVocabulary: ctx.corpusVocabulary,
      profile,
      maxSaker: 16,
      maxHits: 14,
      ctx,
      seedPublicationUrls,
    }),
  ]);
  const hybrid = hybridBuckets;
  const meiliQ = problemStatement.trim() || query;
  const meili = await meilisearchMultiSearch([
    { indexUid: 'stortinget_issues', q: meiliQ, limit: 8 },
    { indexUid: 'stortinget_hearings', q: meiliQ, limit: 6 },
  ]);
  const hits: SakssokSourceHit[] = [
    ...sakPublications,
    ...sporsmal,
    ...hybrid.map((row, index) => ({
    id: `st:${row.url}:${index}`,
    title: row.title,
    url: row.url,
    domain: row.domain,
    snippet: row.snippet,
    publishedAt: row.publishedAt ?? null,
    sourceType: 'stortinget' as const,
  })),
  ];
  if (meili.ok && Array.isArray(meili.data?.results)) {
    for (const result of meili.data.results ?? []) {
      for (const hit of result.hits ?? []) {
        const row = hit as Record<string, unknown>;
        const title = typeof row.title === 'string' ? row.title : '';
        const href = typeof row.href === 'string' ? row.href : '';
        const id = typeof row.id === 'string' ? row.id : href;
        if (!title || !href) continue;
        hits.push({
          id: `meili:${id}`,
          title,
          url: href.startsWith('http')
            ? href
            : href.startsWith('/dashboard')
              ? publicAppPathHref(href)
              : publicAppPathHref(routes.sak(String(row.id ?? id))),
          domain: 'stortinget.no',
          snippet:
            (typeof row.summary === 'string' && row.summary.slice(0, 320)) ||
            (typeof row.short_title === 'string' && row.short_title) ||
            title,
          publishedAt: null,
          sourceType: 'stortinget',
        });
      }
    }
  }
  return filterSourceHits(dedupeHits(hits), profile, {
    dossierMode: true,
    deferStortingetCatalog: true,
  }).slice(0, 16);
}

function subSearchFilterOptions(
  ctx: SakssokJobSearchContext,
  options: { authorityMode?: boolean; dossierMode?: boolean },
) {
  return {
    ...options,
    deferStortingetCatalog: true,
    englishQueries: englishQueriesForDossierFilter(
      ctx.legalHints.englishTerms,
      ctx.eurLexEnglishQueries,
    ),
    englishTerms: ctx.legalHints.englishTerms,
  };
}

function escapeIlikePattern(value: string): string {
  return value.replace(/[%_\\]/g, '\\$&');
}

async function searchRegjeringenSignals(
  query: string,
  profile: SakssokRelevanceProfile,
): Promise<SakssokSourceHit[]> {
  const supabase = getServiceSupabase();
  const terms = meaningfulQueryTerms(query).slice(0, 3);
  const primary = terms[0] ?? query.trim().slice(0, 40);
  const { data } = await supabase
    .from('topic_external_signals')
    .select('title, canonical_url, published_at, summary, kind')
    .in('kind', ['regjeringen_horing'])
    .ilike('title', `%${escapeIlikePattern(primary)}%`)
    .order('published_at', { ascending: false })
    .limit(40);
  const hits: SakssokSourceHit[] = [];
  for (const row of data ?? []) {
    const title = typeof row.title === 'string' ? row.title : '';
    const url = typeof row.canonical_url === 'string' ? row.canonical_url : '';
    if (!title || !url) continue;
    const hay = `${title} ${typeof row.summary === 'string' ? row.summary : ''}`;
    if (!passesAuthorityRelevance(hay, profile)) continue;
    hits.push({
      id: `reg:${url}`,
      title,
      url,
      domain: 'regjeringen.no',
      snippet: typeof row.summary === 'string' ? row.summary.slice(0, 320) : title,
      publishedAt: headlineDate(typeof row.published_at === 'string' ? row.published_at : null),
      sourceType: 'regjeringen',
    });
  }
  return hits;
}

export { createSakssokJobSearchContext };

/** @deprecated Bruk createSakssokJobSearchContext. */
export async function beginSakssokSearchJob(problemStatement: string): Promise<{
  fagmedierCount: number;
  fagmedierTruncated: boolean;
  fagmedierError: string | null;
  context: SakssokJobSearchContext;
}> {
  const context = await createSakssokJobSearchContext(problemStatement);
  return {
    fagmedierCount: context.fagmedierArticles.length,
    fagmedierTruncated: context.fagmedierTruncated,
    fagmedierError: context.fagmedierError,
    context,
  };
}

export function endSakssokSearchJob(): void {
  /* ingen global tilstand */
}

function legalHintsForSub(ctx: SakssokJobSearchContext, subQuery: string): LegalSearchHints {
  const extraNo = meaningfulQueryTerms(subQuery).filter(
    (t) => !ctx.legalHints.norwegianTerms.includes(t),
  );
  return {
    norwegianTerms: [...ctx.legalHints.norwegianTerms, ...extraNo],
    lawTitles: ctx.legalHints.lawTitles,
    englishTerms: ctx.legalHints.englishTerms,
  };
}

function subNewsContext(
  ctx: SakssokJobSearchContext,
  subQuery: string,
  profile: SakssokRelevanceProfile,
): SakssokSourceHit[] {
  return fagmedierRowsToHits({
    articles: ctx.fagmedierArticles,
    query: subQuery,
    extraTerms: profile.concepts.map((c) => c.id),
    profile,
    limit: 12,
  });
}

export function rankFagmedierForQuery(
  articles: FagmedierArticleRow[],
  profile: SakssokRelevanceProfile,
) {
  return rankFagmedierRowsForProfile(articles, profile);
}

async function optionallyRerankHits(
  problemStatement: string,
  hits: SakssokSourceHit[],
): Promise<SakssokSourceHit[]> {
  const order = await rerankSakssokCandidatesWithLocalAi({
    problemStatement,
    candidates: hits.slice(0, 24).map((hit) => ({
      id: hit.id,
      title: hit.title,
      excerpt: hit.snippet ?? hit.bodyText ?? '',
      sourceType: hit.sourceType === 'lovdata' ? 'lovdata' : 'news',
    })),
  });
  if (!order) return hits;
  const byId = new Map(hits.map((hit) => [hit.id, hit]));
  const reranked = order.map((id) => byId.get(id)).filter((hit): hit is SakssokSourceHit => Boolean(hit));
  for (const hit of hits) {
    if (!order.includes(hit.id)) reranked.push(hit);
  }
  return reranked;
}

function dedupeHits(hits: SakssokSourceHit[]): SakssokSourceHit[] {
  const byKey = new Map<string, SakssokSourceHit>();
  for (const hit of hits) {
    const key = canonicalSakssokSourceUrl(hit.url);
    const prev = byKey.get(key);
    byKey.set(key, presentSourceHit(prev ? pickPreferredDuplicateHit(prev, hit) : hit));
  }
  return [...byKey.values()];
}

export async function runSubSearch(
  sub: SakssokSubSearch,
  ctx: SakssokJobSearchContext,
): Promise<{ hits: SakssokSourceHit[]; error?: string }> {
  if (!sub.enabled) return { hits: [] };
  const searchQuery = sub.query.trim() || ctx.problemStatement.trim();
  const profile = profileForSubSearch(ctx, searchQuery);
  const hints = legalHintsForSub(ctx, searchQuery);
  const newsContext = subNewsContext(ctx, searchQuery, profile);

  try {
    let hits: SakssokSourceHit[] = [];
    switch (sub.id as SakssokSubSearchId) {
      case 'gjeldende_rett': {
        const legalQueries = deriveLegalSearchQueries({
          searchQuery,
          newsHits: newsContext,
          hints,
          relevanceProfile: profile,
          corpusVocabulary: ctx.corpusVocabulary,
        });
        const lovRaw = await searchLovdataForSubSearch({
          searchQuery,
          newsHits: newsContext,
          hints,
          relevanceProfile: profile,
          limitPerQuery: 16,
        });
        const lov = rankLovdataByRelevance(
          lovRaw,
          searchQuery,
          newsContext,
          hints,
          profile,
          ctx.corpusVocabulary,
          { resultLimit: 32, maxPerDocument: 1 },
        );
        hits = lov.map((row) =>
          presentSourceHit({
            id: row.id,
            title: [row.title, row.paragraph_display ?? row.paragraph, row.paragraph_heading]
              .filter(Boolean)
              .join(' · ')
              .trim(),
            url: row.lovdata_url ?? `https://lovdata.no/dokument/${row.dokid ?? row.document_id}`,
            domain: 'lovdata.no',
            snippet: row.excerpt,
            publishedAt: row.last_change_in_force ?? row.date_in_force,
            sourceType: 'lovdata',
            bodyText: row.excerpt,
          }),
        );
        hits = await optionallyRerankHits(ctx.problemStatement, hits);
        hits = hits.slice(0, 8);
        break;
      }
      case 'myndighet': {
        const [regjeringen, rssResult] = await Promise.all([
          searchRegjeringenSignals(searchQuery, profile),
          loadRssHeadlinesForSakssok(searchQuery, profile, { authorityMode: true }),
        ]);
        const rssErrors: string[] = [];
        if (rssResult.error) rssErrors.push(rssResult.error);
        const rss = rssResult.rows;
        const etatHits = fagmedierRowsToHits({
          articles: ctx.fagmedierArticles,
          query: searchQuery,
          extraTerms: [],
          profile,
          authorityMode: true,
          filter: (r) => r.kildetype === 'etat' || r.kildetype === 'interesseorganisasjon',
        });
        hits = dedupeHits([
          ...regjeringen,
          ...etatHits,
          ...rss.map((row) => ({
            id: `rss:${row.url}`,
            title: row.title,
            url: row.url,
            domain: new URL(row.url).hostname.replace(/^www\./, ''),
            snippet: row.ingress ?? row.title,
            publishedAt: headlineDate(row.published_at),
            sourceType: 'media' as const,
            outlet: row.source ?? undefined,
          })),
        ]);
        if (rssErrors.length > 0) {
          return { hits, error: rssErrors.join(' · ') };
        }
        break;
      }
      case 'stortinget':
        hits = await searchStortingetBundle(searchQuery, ctx.problemProfile, ctx.problemStatement, ctx);
        break;
      case 'eu_eos': {
        const legalQueries = deriveLegalSearchQueries({
          searchQuery,
          newsHits: newsContext,
          hints,
          relevanceProfile: profile,
          corpusVocabulary: ctx.corpusVocabulary,
        });
        const lovRaw = await searchLovdataForSubSearch({
          searchQuery,
          newsHits: newsContext,
          hints,
          relevanceProfile: profile,
          limitPerQuery: 8,
        });
        const lov = rankLovdataByRelevance(
          lovRaw,
          searchQuery,
          newsContext,
          hints,
          profile,
          ctx.corpusVocabulary,
          { resultLimit: 16, maxPerDocument: 1 },
        );
        const eosRefs = collectEosRefsWithContext(lov);
        const eosHits = lov
          .filter((row) => row.eos_references.length > 0)
          .map((row) =>
            presentSourceHit({
              id: `eos:${row.id}`,
              title: `${row.title} (EØS-referanser)`,
              url: row.lovdata_url ?? `https://lovdata.no/dokument/${row.dokid}`,
              domain: 'lovdata.no',
              snippet: row.eos_references.join('; ').slice(0, 320),
              publishedAt: row.last_change_in_force,
              sourceType: 'lovdata' as const,
              bodyText: row.excerpt,
            }),
          );
        const fallbackPlan = englishEurLexFallbackPlan(hints);
        let fallbackQuery = 'skip' in fallbackPlan ? '' : fallbackPlan.query;
        if (!fallbackQuery.trim()) {
          fallbackQuery = (await proposeEurLexSearchQueryWithLocalAi(ctx.problemStatement)) ?? '';
          if (fallbackQuery) {
            sakssokLog('eurlex_ai_query', { query_len: fallbackQuery.length });
          }
        }
        if (fallbackQuery.trim()) {
          ctx.eurLexEnglishQueries.push(fallbackQuery.trim());
        }
        const eur = await searchEurLexForEosReferences(eosRefs, fallbackQuery, {
          norwegianRankTerms: meaningfulQueryTerms(searchQuery),
          englishRankTerms: hints.englishTerms,
        });
        const eurErrors: string[] = [];
        if (eur.error) eurErrors.push(eur.error);
        if ('skip' in fallbackPlan && !fallbackQuery.trim() && eosRefs.length > 0) {
          eurErrors.push(fallbackPlan.reason);
        }
        hits = dedupeHits([
          ...eosHits,
          ...eur.hits.map((row) => ({
            id: `eur:${row.celex ?? row.url}`,
            title: row.title,
            url: row.url,
            domain: 'eur-lex.europa.eu',
            snippet: row.snippet,
            publishedAt: row.date,
            sourceType: 'eurlex' as const,
          })),
        ]);
        if (eurErrors.length > 0) {
          const error = eurErrors.map((e) => `EUR-Lex: ${e}`).join(' · ');
          if (hits.length === 0) {
            return { hits, error };
          }
          sakssokLog('eurlex_partial_error', { message: error.slice(0, 240) });
        }
        break;
      }
      case 'argumenter': {
        const st = await searchStortingetBundle(
          searchQuery,
          ctx.problemProfile,
          ctx.problemStatement,
          ctx,
        );
        const mediaHits = fagmedierRowsToHits({
          articles: ctx.fagmedierArticles,
          query: searchQuery,
          extraTerms: [],
          profile,
          filter: (r) => r.kildetype !== 'etat',
        });
        hits = dedupeHits([...mediaHits, ...st]);
        break;
      }
      default: {
        const _never: never = sub.id as never;
        return _never;
      }
    }

    hits = filterSourceHits(
      hits,
      ctx.problemProfile,
      subSearchFilterOptions(ctx, {
        authorityMode: sub.id === 'myndighet',
        dossierMode: true,
      }),
    );

    if (hits.length < 3 && sub.id !== 'gjeldende_rett' && sub.id !== 'stortinget') {
      const extra = await searchAgencyPagesViaSearxng(
        `${ctx.problemStatement} ${searchQuery}`.trim(),
        { limit: 8 },
      );
      const filtered = filterSourceHits(
        extra,
        ctx.problemProfile,
        subSearchFilterOptions(ctx, { authorityMode: true, dossierMode: true }),
      );
      hits = dedupeHits([...hits, ...filtered]);
    }

    return { hits: hits.slice(0, 20) };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Søket feilet';
    return { hits: [], error: message };
  }
}

export async function enrichHitsWithPageText(
  hits: SakssokSourceHit[],
  options: {
    maxFetches?: number;
    problemProfile?: SakssokRelevanceProfile;
    fetchDiagnostics?: SakssokSourceFetchDiagnostic[];
  } = {},
): Promise<SakssokSourceHit[]> {
  const cap = options.maxFetches ?? 12;
  const sorted = [...hits].sort((a, b) => {
    const score = (hit: SakssokSourceHit) => {
      let s = 0;
      if (!hit.bodyText && !hit.unreadable) s += 2;
      if (hit.sourceType === 'stortinget' || hit.sourceType === 'etat') s += 1;
      if (stortingetPublicationNeedsDeferredRelevance(hit)) s += 6;
      return s;
    };
    return score(b) - score(a);
  });
  const out: SakssokSourceHit[] = [];
  let fetched = 0;
  const byUrl = new Map<string, SakssokSourceHit>();
  for (const hit of sorted) {
    const urlKey = canonicalSakssokSourceUrl(hit.url);
    if (hit.bodyText || hit.sourceType === 'lovdata') {
      const prev = byUrl.get(urlKey);
      byUrl.set(urlKey, prev ? pickPreferredDuplicateHit(prev, hit) : hit);
      continue;
    }
    if (fetched >= cap) {
      const prev = byUrl.get(urlKey);
      byUrl.set(urlKey, prev ? pickPreferredDuplicateHit(prev, hit) : hit);
      continue;
    }
    fetched += 1;
    const { hit: enriched, diagnostic } = await enrichHitBodyFromFullTextFetch(hit, {
      relevanceProfile: options.problemProfile,
    });
    options.fetchDiagnostics?.push(diagnostic);
    const merged = {
      ...enriched,
      unreadable: enriched.unreadable || diagnostic.unreadable,
      snippet: enriched.unreadable
        ? `${hit.snippet} (Teksten kunne ikke leses${diagnostic.note ? `: ${diagnostic.note}` : ''})`
        : hit.snippet,
    };
    const prev = byUrl.get(urlKey);
    byUrl.set(urlKey, prev ? pickPreferredDuplicateHit(prev, merged) : merged);
  }
  for (const hit of hits) {
    out.push(byUrl.get(canonicalSakssokSourceUrl(hit.url)) ?? hit);
  }
  return out;
}

export function hitNeedsFullTextForArguments(hit: SakssokSourceHit): boolean {
  if (hit.unreadable) return false;
  const body = (hit.bodyText ?? hit.snippet).trim();
  if (hit.sourceType === 'fagmedium') {
    if (body.length >= 1_400) return false;
    const title = hit.title.trim();
    if (!title) return body.length < 900;
    return body.length < Math.max(500, title.length + 80);
  }
  if (hit.sourceType === 'stortinget') {
    if (body.length < 400) return true;
    return !stortingetPublicationHasSubstance(body);
  }
  if (hit.sourceType === 'regjeringen' || hit.sourceType === 'web' || hit.sourceType === 'media') {
    return body.length < 500;
  }
  return false;
}

export async function enrichHitForArgumentExtraction(
  hit: SakssokSourceHit,
  options: {
    fetchDiagnostics?: SakssokSourceFetchDiagnostic[];
    problemProfile?: SakssokRelevanceProfile;
  } = {},
): Promise<SakssokSourceHit> {
  const profile = options.problemProfile;
  const finalize = (candidate: SakssokSourceHit) =>
    profile ? (postProcessStortingetEnrichedHits([candidate], profile)[0] ?? candidate) : candidate;

  if (!hitNeedsFullTextForArguments(hit)) {
    return finalize(hit);
  }
  const urlKey = canonicalSakssokSourceUrl(hit.url);
  const prior = options.fetchDiagnostics?.find(
    (row) => canonicalSakssokSourceUrl(row.url) === urlKey,
  );
  if (
    prior &&
    prior.chars >= 120 &&
    hit.bodyText &&
    hit.bodyText.trim().length >= prior.chars - 20
  ) {
    return finalize(hit);
  }
  const { hit: enriched, diagnostic } = await enrichHitBodyFromFullTextFetch(hit, {
    relevanceProfile: profile,
  });
  options.fetchDiagnostics?.push(diagnostic);
  return finalize(enriched);
}