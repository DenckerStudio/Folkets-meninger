import { searchStortingetSources } from '@/lib/sources/stortinget-search';
import { meilisearchMultiSearch } from '@/lib/meilisearch/client';
import { searchLovdataParagraphsMulti } from '@/lib/lovdata/meilisearch-index';
import { searchEurLexForEosReferences } from '@/lib/eurlex/cellar-search';
import {
  englishEurLexFallbackPlan,
  deriveLegalSearchQueries,
  rankLovdataByRelevance,
} from '@/lib/admin/research/sakssok/legal-search-terms';
import {
  deterministicQueryExpansion,
  proposeQueryExpansionWithLocalAi,
} from '@/lib/admin/research/sakssok/local-ai';
import {
  clearSakssokRelevanceCorpus,
  meaningfulQueryTerms,
  passesRelevanceThreshold,
  setSakssokRelevanceCorpus,
  textRelevanceScore,
} from '@/lib/admin/research/sakssok/query-terms';
import type { FagmedierArticleRow } from '@/lib/admin/research/fagmedier/service';
import {
  loadAllFagmedierArticles,
  loadRssHeadlinesForSakssok,
} from '@/lib/admin/research/fagmedier/service';
import { fetchPageText } from '@/lib/admin/crawl4ai/fetch-page';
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

async function searchStortingetBundle(query: string): Promise<SakssokSourceHit[]> {
  const hybrid = await searchStortingetSources(query, { limit: 10 });
  const meili = await meilisearchMultiSearch([
    { indexUid: 'stortinget_issues', q: query, limit: 8 },
    { indexUid: 'stortinget_hearings', q: query, limit: 6 },
  ]);
  const hits: SakssokSourceHit[] = hybrid.map((row, index) => ({
    id: `st:${row.url}:${index}`,
    title: row.title,
    url: row.url,
    domain: row.domain,
    snippet: row.snippet,
    publishedAt: row.publishedAt ?? null,
    sourceType: 'stortinget',
  }));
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
  return dedupeHits(hits).slice(0, 16);
}

function escapeIlikePattern(value: string): string {
  return value.replace(/[%_\\]/g, '\\$&');
}

async function searchRegjeringenSignals(query: string): Promise<SakssokSourceHit[]> {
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
    if (!passesRelevanceThreshold(hay, query)) continue;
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

let sakssokFagmedierCache: FagmedierArticleRow[] | null = null;
let sakssokNewsContext: SakssokSourceHit[] = [];
let sakssokQueryExtraTerms: string[] = [];
let sakssokBeginError: string | null = null;

export async function beginSakssokSearchJob(problemStatement: string): Promise<{
  fagmedierCount: number;
  fagmedierTruncated: boolean;
  fagmedierError: string | null;
}> {
  sakssokBeginError = null;
  const loaded = await loadAllFagmedierArticles({ forceRefresh: true });
  if (loaded.tableMissing) {
    sakssokFagmedierCache = [];
    sakssokBeginError = 'Fagmedier-tabellen (folkets_fagmedier) kunne ikke lastes';
  } else {
    sakssokFagmedierCache = loaded.rows;
  }
  const aiExtra = await proposeQueryExpansionWithLocalAi(problemStatement);
  sakssokQueryExtraTerms = [
    ...new Set([...(aiExtra ?? []), ...deterministicQueryExpansion(problemStatement)]),
  ];
  const corpusHays = fagmedierArticlesForSearch().map(
    (row) => `${row.tittel} ${row.ingress} ${row.omrade}`,
  );
  setSakssokRelevanceCorpus(corpusHays, problemStatement, sakssokQueryExtraTerms);
  sakssokNewsContext = fagmedierToHits(fagmedierArticlesForSearch(), problemStatement);
  return {
    fagmedierCount: sakssokFagmedierCache.length,
    fagmedierTruncated: loaded.truncated,
    fagmedierError: sakssokBeginError,
  };
}

export function endSakssokSearchJob(): void {
  sakssokFagmedierCache = null;
  sakssokNewsContext = [];
  sakssokQueryExtraTerms = [];
  sakssokBeginError = null;
  clearSakssokRelevanceCorpus();
}

function fagmedierArticlesForSearch(): FagmedierArticleRow[] {
  return sakssokFagmedierCache ?? [];
}

export function rankFagmedierForQuery(
  articles: FagmedierArticleRow[],
  query: string,
  extraTerms: string[] = [],
): Array<{ tittel: string; kilde: string; url: string; score: number }> {
  const scored: Array<{ tittel: string; kilde: string; url: string; score: number }> = [];
  for (const row of articles) {
    const hay = `${row.tittel} ${row.ingress} ${row.omrade}`;
    if (!passesRelevanceThreshold(hay, query, extraTerms)) continue;
    scored.push({
      tittel: row.tittel,
      kilde: row.kilde,
      url: row.url,
      score: textRelevanceScore(hay, query, extraTerms),
    });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored;
}

function fagmedierToHits(
  articles: FagmedierArticleRow[],
  query: string,
): SakssokSourceHit[] {
  const extra = sakssokQueryExtraTerms;
  const scored: Array<{ hit: SakssokSourceHit; score: number }> = [];
  for (const row of articles) {
    const hay = `${row.tittel} ${row.ingress} ${row.omrade}`;
    if (!passesRelevanceThreshold(hay, query, extra)) continue;
    const ingress = row.ingress || row.tittel;
    scored.push({
      score: textRelevanceScore(hay, query, extra),
      hit: {
      id: `fag:${row.url}`,
      title: row.tittel,
      url: row.url,
      domain: new URL(row.url).hostname.replace(/^www\./, ''),
      snippet: ingress,
      publishedAt: headlineDate(row.publisert),
      sourceType: row.kildetype,
      kildetype: row.kildetype,
      outlet: row.kilde,
      bodyText: `${row.tittel}. ${row.ingress}`.trim(),
      },
    });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 12).map((row) => row.hit);
}

function dedupeHits(hits: SakssokSourceHit[]): SakssokSourceHit[] {
  const seen = new Set<string>();
  const out: SakssokSourceHit[] = [];
  for (const hit of hits) {
    const key = hit.url.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(hit);
  }
  return out;
}

export async function runSubSearch(
  sub: SakssokSubSearch,
  problemStatement: string,
): Promise<{ hits: SakssokSourceHit[]; error?: string }> {
  if (!sub.enabled) return { hits: [] };
  const query = sub.query.trim() || problemStatement.trim();
  const newsContext = sakssokNewsContext;
  try {
    let hits: SakssokSourceHit[] = [];
    switch (sub.id as SakssokSubSearchId) {
      case 'gjeldende_rett': {
        const legalQueries = deriveLegalSearchQueries(problemStatement, newsContext);
        const lovRaw = await searchLovdataParagraphsMulti(legalQueries, 12);
        const lov = rankLovdataByRelevance(lovRaw, problemStatement, newsContext).slice(0, 8);
        hits = lov.map((row) => ({
          id: row.id,
          title: `${row.title} ${row.paragraph}`.trim(),
          url: row.lovdata_url ?? `https://lovdata.no/dokument/${row.dokid ?? row.document_id}`,
          domain: 'lovdata.no',
          snippet: row.excerpt,
          publishedAt: row.last_change_in_force ?? row.date_in_force,
          sourceType: 'lovdata',
          bodyText: row.excerpt,
        }));
        break;
      }
      case 'myndighet': {
        const [regjeringen, rssResult] = await Promise.all([
          searchRegjeringenSignals(query),
          loadRssHeadlinesForSakssok(query),
        ]);
        const rssErrors: string[] = [];
        if (rssResult.error) rssErrors.push(rssResult.error);
        const rss = rssResult.rows;
        const etatHits = fagmedierToHits(
          fagmedierArticlesForSearch().filter(
            (r) => r.kildetype === 'etat' || r.kildetype === 'interesseorganisasjon',
          ),
          query,
        );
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
        hits = await searchStortingetBundle(query);
        break;
      case 'eu_eos': {
        const legalQueries = deriveLegalSearchQueries(problemStatement, newsContext);
        const lov = await searchLovdataParagraphsMulti(legalQueries, 8);
        const eosRefs = [...new Set(lov.flatMap((row) => row.eos_references))];
        const eosHits = lov
          .filter((row) => row.eos_references.length > 0)
          .map((row) => ({
            id: `eos:${row.id}`,
            title: `${row.title} (EØS-referanser)`,
            url: row.lovdata_url ?? `https://lovdata.no/dokument/${row.dokid}`,
            domain: 'lovdata.no',
            snippet: row.eos_references.join('; ').slice(0, 320),
            publishedAt: row.last_change_in_force,
            sourceType: 'lovdata' as const,
            bodyText: row.excerpt,
          }));
        const fallbackPlan = englishEurLexFallbackPlan(problemStatement, newsContext);
        const fallbackQuery = 'skip' in fallbackPlan ? '' : fallbackPlan.query;
        const eur = await searchEurLexForEosReferences(eosRefs, fallbackQuery, {
          subjectTerms: meaningfulQueryTerms(problemStatement),
        });
        const eurErrors: string[] = [];
        if (eur.error) eurErrors.push(eur.error);
        if ('skip' in fallbackPlan && eosRefs.length > 0) {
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
          return { hits, error: eurErrors.map((e) => `EUR-Lex: ${e}`).join(' · ') };
        }
        break;
      }
      case 'argumenter': {
        const st = await searchStortingetBundle(query);
        const mediaHits = fagmedierToHits(
          fagmedierArticlesForSearch().filter((r) => r.kildetype !== 'etat'),
          query,
        );
        hits = dedupeHits([...mediaHits, ...st]);
        break;
      }
      default: {
        const _never: never = sub.id as never;
        return _never;
      }
    }

    if (hits.length < 3 && sub.id !== 'gjeldende_rett') {
      const extra = await searchAgencyPagesViaSearxng(query, { limit: 6 });
      hits = dedupeHits([...hits, ...extra]);
    }

    return { hits: hits.slice(0, 20) };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Søket feilet';
    return { hits: [], error: message };
  }
}

export async function enrichHitsWithPageText(
  hits: SakssokSourceHit[],
  options: { maxFetches?: number } = {},
): Promise<SakssokSourceHit[]> {
  const cap = options.maxFetches ?? 6;
  const out: SakssokSourceHit[] = [];
  let fetched = 0;
  for (const hit of hits) {
    if (hit.bodyText || hit.sourceType === 'lovdata') {
      out.push(hit);
      continue;
    }
    if (fetched >= cap) {
      out.push(hit);
      continue;
    }
    fetched += 1;
    const page = await fetchPageText(hit.url);
    out.push({
      ...hit,
      bodyText: page.unreadable ? hit.snippet : page.text || hit.snippet,
      unreadable: page.unreadable,
      snippet: page.unreadable
        ? `${hit.snippet} (Teksten kunne ikke leses${page.note ? `: ${page.note}` : ''})`
        : hit.snippet,
    });
  }
  return out;
}