import { fetchCentralQueryEmbedding } from '@/lib/chat/query-embed';
import {
  aggregateHybridChunksByIssue,
  mergeFtsAndHybridIssueRanks,
} from '@/lib/search/stortinget-issue-ranking';
import { getChatRagRpcClient } from '@/lib/chat/rag-rpc-client';
import { searchIssuesForChat } from '@/lib/chat/rag';
import {
  isMissingSearchChunksHybridRpcError,
  warnChatRpcError,
} from '@/lib/chat/rag-rpc-error';
import type { DebateSummarySakCandidate } from '@/lib/research/debate-summaries/build-drafts';

async function loadIssueTitles(ids: readonly string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const rpc = getChatRagRpcClient();
  if (!rpc || ids.length === 0) return map;
  try {
    const { data, error } = await rpc
      .from('stortinget_issues')
      .select('id, title:detail_json->>tittel, kort:detail_json->>korttittel')
      .in('id', [...ids]);
    if (error || !Array.isArray(data)) return map;
    for (const row of data as Array<Record<string, unknown>>) {
      const id = String(row.id ?? '').trim();
      if (!id) continue;
      const title =
        (typeof row.kort === 'string' && row.kort.trim()) ||
        (typeof row.title === 'string' && row.title.trim()) ||
        id;
      map.set(id, title);
    }
  } catch {
    return map;
  }
  return map;
}

export async function searchDebateSummarySakCandidates(
  query: string,
  limit = 3,
): Promise<DebateSummarySakCandidate[]> {
  const needle = query.trim();
  if (!needle) return [];

  const rpc = getChatRagRpcClient();
  if (!rpc?.rpc) return [];

  const scoreById = new Map<string, number>();

  const embedding = await fetchCentralQueryEmbedding(needle.slice(0, 200));
  if (embedding) {
    try {
      const hybridRes = await rpc.rpc('search_chunks_hybrid', {
        query_text: needle.slice(0, 200),
        query_embedding: embedding,
        filter_issue_ids: null,
        filter_document_kinds: null,
        filter_sesjon: null,
        filter_komite: null,
        filter_ferdigbehandlet: null,
        filter_published_after: null,
        filter_hearing_id: null,
        match_count: 48,
      });
      if (hybridRes.error) {
        if (!isMissingSearchChunksHybridRpcError(hybridRes.error)) {
          warnChatRpcError('search_chunks_hybrid', hybridRes.error);
        }
      } else if (Array.isArray(hybridRes.data)) {
        for (const row of aggregateHybridChunksByIssue(
          hybridRes.data as Record<string, unknown>[],
        )) {
          scoreById.set(row.id, row.score);
        }
      }
    } catch {
      // hybrid optional
    }
  }

  try {
    const ftsIssues = await searchIssuesForChat(needle.slice(0, 200), Math.max(limit * 3, 12), rpc);
    ftsIssues.forEach((issue, index) => {
      const key = issue.id.trim();
      if (!key) return;
      const rankScore = 1 / (60 + index + 1);
      scoreById.set(key, (scoreById.get(key) ?? 0) + rankScore);
    });
  } catch {
    // fts optional
  }

  const ranked = [...scoreById.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit);

  if (ranked.length === 0) {
    const ftsRanked = mergeFtsAndHybridIssueRanks(
      [],
      [...scoreById.entries()].map(([id, score]) => ({ id, score })),
      limit,
    );
    if (ftsRanked.length === 0) return [];
    const titles = await loadIssueTitles(ftsRanked);
    return ftsRanked.map((id) => ({
      issue_id: id,
      title: titles.get(id) ?? id,
      score: Number(scoreById.get(id)?.toFixed(4) ?? 0),
    }));
  }

  const titles = await loadIssueTitles(ranked.map(([id]) => id));
  return ranked.map(([id, score]) => ({
    issue_id: id,
    title: titles.get(id) ?? id,
    score: Number(score.toFixed(4)),
  }));
}