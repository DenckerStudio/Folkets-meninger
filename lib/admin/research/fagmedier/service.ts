import {
  FAGMEDIER_KILDE_TYPES,
  type FagmedierKildetype,
  fagmedierKildetypeLabel,
  readFagmedierStatusTableId,
  readFagmedierStatusTableName,
  RSS_HEADLINES_TABLE_ID,
} from '@/lib/admin/research/fagmedier/config';
import { loadAllFagmedierArticles } from '@/lib/admin/research/fagmedier/article-cache';
import { fetchN8nDataTableRows } from '@/lib/admin/research/fagmedier/n8n-data-table';
import {
  createRelevanceProfile,
  passesAuthorityRelevance,
  passesRelevanceThreshold,
  textRelevanceScore,
  type SakssokRelevanceProfile,
} from '@/lib/admin/research/sakssok/query-terms';

export type FagmedierArticleRow = {
  url: string;
  tittel: string;
  ingress: string;
  publisert: string | null;
  kilde: string;
  omrade: string;
  kildetype: FagmedierKildetype;
};

export type FagmedierFeedStatusRow = {
  kilde: string;
  feed_url: string;
  omrade: string;
  kildetype: FagmedierKildetype;
  sist_sjekket: string | null;
  sist_ok: string | null;
  nyeste_sak: string | null;
  status: 'ok' | 'feil' | 'utdatert' | string;
  feilmelding: string | null;
  antall: number | null;
};

export type RssHeadlineRow = {
  url: string;
  title: string;
  published_at: string | null;
  source: string | null;
  ingress: string | null;
};

function cell(row: Record<string, unknown>, key: string): string {
  const direct = row[key];
  if (typeof direct === 'string') return direct.trim();
  const wrapped = row[key.toLowerCase()];
  if (wrapped && typeof wrapped === 'object' && wrapped !== null && 'value' in wrapped) {
    const value = (wrapped as { value?: unknown }).value;
    return typeof value === 'string' ? value.trim() : String(value ?? '').trim();
  }
  return '';
}

export async function loadFagmedierArticlesForAdmin(): Promise<{
  rows: FagmedierArticleRow[];
  tableMissing: boolean;
  pagesFetched: number;
  truncated: boolean;
}> {
  return loadAllFagmedierArticles();
}

export async function loadFagmedierFeedStatusForAdmin(): Promise<{
  rows: FagmedierFeedStatusRow[];
  tableMissing: boolean;
}> {
  const fetched = await fetchN8nDataTableRows(readFagmedierStatusTableName(), {
    tableId: readFagmedierStatusTableId(),
    limit: 100,
    maxPages: 2,
  });
  if (!fetched.ok) return { rows: [], tableMissing: true };
  const rows: FagmedierFeedStatusRow[] = [];
  for (const raw of fetched.rows) {
    if (!raw || typeof raw !== 'object') continue;
    const row = raw as Record<string, unknown>;
    rows.push({
      kilde: cell(row, 'kilde'),
      feed_url: cell(row, 'feed_url'),
      omrade: cell(row, 'omrade'),
      kildetype: ((FAGMEDIER_KILDE_TYPES as readonly string[]).includes(cell(row, 'kildetype'))
        ? cell(row, 'kildetype')
        : 'fagmedium') as FagmedierKildetype,
      sist_sjekket: cell(row, 'sist_sjekket') || null,
      sist_ok: cell(row, 'sist_ok') || null,
      nyeste_sak: cell(row, 'nyeste_sak') || null,
      status: cell(row, 'status') || 'ukjent',
      feilmelding: cell(row, 'feilmelding') || null,
      antall: Number(cell(row, 'antall')) || null,
    });
  }
  return { rows, tableMissing: false };
}

export async function loadRssHeadlinesForSakssok(
  query: string,
  profile?: SakssokRelevanceProfile,
  options?: { authorityMode?: boolean },
): Promise<{
  rows: RssHeadlineRow[];
  error: string | null;
}> {
  const fetched = await fetchN8nDataTableRows('rss_headline', {
    tableId: RSS_HEADLINES_TABLE_ID,
    limit: 100,
    maxPages: 40,
    sortBy: 'published_at:desc',
  });
  if (!fetched.ok) {
    return {
      rows: [],
      error: `Kunne ikke laste nyhetsoverskrifter (rss_headline): ${fetched.reason}`,
    };
  }
  const relevanceProfile =
    profile ??
    createRelevanceProfile({
      corpusHays: [],
      query,
      extraTerms: [],
    });

  const parsed: Array<RssHeadlineRow & { score: number }> = [];
  for (const raw of fetched.rows) {
    if (!raw || typeof raw !== 'object') continue;
    const row = raw as Record<string, unknown>;
    const title = cell(row, 'title') || cell(row, 'tittel');
    const url = cell(row, 'url');
    if (!title || !url) continue;
    const hay = `${title} ${cell(row, 'ingress')}`;
    const passes = options?.authorityMode
      ? passesAuthorityRelevance(hay, relevanceProfile)
      : passesRelevanceThreshold(hay, relevanceProfile);
    if (!passes) continue;
    parsed.push({
      url,
      title,
      ingress: cell(row, 'ingress') || null,
      published_at: cell(row, 'published_at') || cell(row, 'publisert') || null,
      source: cell(row, 'source') || cell(row, 'kilde') || null,
      score: textRelevanceScore(hay, relevanceProfile),
    });
  }
  parsed.sort((a, b) => b.score - a.score);
  return {
    rows: parsed.slice(0, 12).map(({ score: _score, ...row }) => row),
    error: null,
  };
}

export { fagmedierKildetypeLabel, loadAllFagmedierArticles };