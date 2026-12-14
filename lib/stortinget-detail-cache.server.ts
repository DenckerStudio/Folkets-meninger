import 'server-only';

import { getServiceSupabase } from './supabase';
import { getSakDetail, type StortingetSakDetail } from './stortinget';
import { resolveSakListStatus, resolveSakStatusFromSources } from './sak-status';
import { mapSakPresentation } from './stortinget-sak-presentation';
import { claimAiSummaryWebhook } from './ai-summary/service';
import { shouldTriggerMissingSummaryWebhook } from './ai-summary/webhook-eligibility';
import { triggerAiSummaryWebhook } from './trigger-ai-summary-webhook';
import { buildAiSummarySource, type AiSummaryChunkSource, type AiSummaryDocumentSource } from './ai-summary/source-context';
import { ingestSakDocuments } from './stortinget-document-ingest.server';
import type { SakIssueMeta } from './stortinget-detail-cache-types';
import { getSakVotingWindow } from './sak-voting-window';
import { parseStortingetDotNetDateToTimestamptz } from './stortinget-utils';

export type { SakIssueMeta } from './stortinget-detail-cache-types';

const DETAIL_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

function buildIssueUpsert(
  sakId: string,
  detail: StortingetSakDetail,
  presentation: ReturnType<typeof mapSakPresentation>,
  source: Awaited<ReturnType<typeof buildAiSummarySource>>,
  lastUpdatedAt?: string | null,
) {
  const treatmentStatus = resolveSakListStatus({
    ferdigbehandlet: detail.ferdigbehandlet,
    numericStatus: detail.status,
  });
  const votingWindow = getSakVotingWindow(detail, { ferdigbehandlet: detail.ferdigbehandlet });
  const sistOppdatert =
    parseStortingetDotNetDateToTimestamptz(detail.sist_oppdatert_dato ?? '') || lastUpdatedAt || null;

  return {
    id: sakId,
    title: presentation.title || detail.korttittel || detail.tittel || `Sak ${sakId}`,
    summary: presentation.summary || detail.tittel || null,
    status: treatmentStatus,
    ferdigbehandlet: typeof detail.ferdigbehandlet === 'boolean' ? detail.ferdigbehandlet : null,
    voting_closes_at: votingWindow.closesAt?.toISOString() ?? null,
    sak_kind: presentation.kind,
    henvisning: presentation.henvisning,
    dokumentgruppe: typeof detail.dokumentgruppe === 'number' ? detail.dokumentgruppe : null,
    detail_json: detail,
    last_synced_at: new Date().toISOString(),
    last_updated_at: sistOppdatert,
    ai_summary_source_context: source.text,
    ai_summary_source_json: source.json,
    ai_summary_source_hash: source.hash,
    ai_summary_source_updated_at: new Date().toISOString(),
  };
}

export async function getSakIssueMeta(sakId: string): Promise<SakIssueMeta | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }

  try {
    const service = getServiceSupabase();
    const { data } = await service
      .from('stortinget_issues')
      .select('status, ferdigbehandlet, voting_closes_at, last_updated_at, short_title')
      .eq('id', sakId)
      .maybeSingle();

    if (!data) return null;

    return {
      lastUpdatedAt: data.last_updated_at ?? null,
      status: resolveSakStatusFromSources({
        ferdigbehandlet: data.ferdigbehandlet,
        cachedStatus: data.status,
      }),
      ferdigbehandlet:
        typeof data.ferdigbehandlet === 'boolean'
          ? data.ferdigbehandlet
          : null,
      votingClosesAt: data.voting_closes_at ?? null,
      shortTitle: typeof data.short_title === 'string' ? data.short_title.trim() || null : null,
    };
  } catch {
    return null;
  }
}

export async function refreshSakDetailCache(sakId: string): Promise<StortingetSakDetail | null> {
  return getCachedSakDetail(sakId, { forceRefresh: true });
}

export async function refreshSakStatusOnly(sakId: string): Promise<StortingetSakDetail | null> {
  return getCachedSakDetail(sakId, { forceRefresh: true, statusOnly: true });
}

export async function getCachedSakDetail(
  sakId: string,
  opts?: { forceRefresh?: boolean; statusOnly?: boolean; skipBackgroundIngest?: boolean },
): Promise<StortingetSakDetail | null> {
  const { isResearchTopicDedicatedIssueId } = await import(
    './sak/research-topic-dedicated-issue'
  );
  const { buildDedicatedResearchTopicSakDetail } = await import(
    './sak/dedicated-research-topic-bundle'
  );

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    if (isResearchTopicDedicatedIssueId(sakId)) {
      return null;
    }
    return getSakDetail(sakId, { nextRevalidateSeconds: 3600 });
  }

  let service;
  try {
    service = getServiceSupabase();
  } catch {
    if (isResearchTopicDedicatedIssueId(sakId)) {
      return null;
    }
    return getSakDetail(sakId, { nextRevalidateSeconds: 3600 });
  }

  if (isResearchTopicDedicatedIssueId(sakId)) {
    const { data: row } = await service
      .from('stortinget_issues')
      .select('title, summary')
      .eq('id', sakId)
      .maybeSingle();
    if (!row?.title?.trim()) {
      return null;
    }
    return buildDedicatedResearchTopicSakDetail(sakId, {
      title: row.title,
      summary: typeof row.summary === 'string' ? row.summary : null,
    });
  }

  const { data: cached } = await service
    .from('stortinget_issues')
    .select('title, summary, detail_json, last_synced_at, last_updated_at, ai_summary_source_hash')
    .eq('id', sakId)
    .single();

  if (!opts?.forceRefresh && cached?.detail_json) {
    const age = Date.now() - new Date(cached.last_synced_at).getTime();
    if (age < DETAIL_CACHE_MAX_AGE_MS) {
      return cached.detail_json as StortingetSakDetail;
    }
  }

  const detail = await getSakDetail(sakId, { nextRevalidateSeconds: 3600 });
  if (!detail) return (cached?.detail_json as StortingetSakDetail | undefined) ?? null;

  const presentation = mapSakPresentation({
    korttittel: detail.korttittel,
    tittel: detail.tittel,
    henvisning: detail.henvisning,
    dokumentgruppe: typeof detail.dokumentgruppe === 'number' ? detail.dokumentgruppe : null,
    emneNavn: detail.emne_liste?.[0]?.navn,
  });

  if (opts?.statusOnly) {
    await service.from('stortinget_issues').upsert(
      {
        id: sakId,
        title: presentation.title || detail.korttittel || detail.tittel || `Sak ${sakId}`,
        summary: presentation.summary || detail.tittel || null,
        status: resolveSakListStatus({
          ferdigbehandlet: detail.ferdigbehandlet,
          numericStatus: detail.status,
        }),
        ferdigbehandlet: typeof detail.ferdigbehandlet === 'boolean' ? detail.ferdigbehandlet : null,
        voting_closes_at:
          getSakVotingWindow(detail, { ferdigbehandlet: detail.ferdigbehandlet }).closesAt?.toISOString() ??
          null,
        sak_kind: presentation.kind,
        henvisning: presentation.henvisning,
        dokumentgruppe: typeof detail.dokumentgruppe === 'number' ? detail.dokumentgruppe : null,
        detail_json: detail,
        last_synced_at: new Date().toISOString(),
        last_updated_at:
          parseStortingetDotNetDateToTimestamptz(detail.sist_oppdatert_dato ?? '') ||
          cached?.last_updated_at ||
          null,
      },
      { onConflict: 'id' },
    );
    return detail;
  }

  const source = await updateAiSummarySource(service, sakId, detail, {
    title: presentation.title || `Sak ${sakId}`,
    summary: presentation.summary || null,
  });

  await service.from('stortinget_issues').upsert(
    buildIssueUpsert(sakId, detail, presentation, source, cached?.last_updated_at ?? null),
    { onConflict: 'id' },
  );

  const { data: existingSummary, error: summaryReadError } = await service
    .from('issue_ai_summaries')
    .select('stortinget_issue_id')
    .eq('stortinget_issue_id', sakId)
    .maybeSingle();

  if (summaryReadError) {
    console.error('[detail-cache] Kunne ikke sjekke om sammendrag finnes:', summaryReadError);
  } else if (shouldTriggerMissingSummaryWebhook(null, existingSummary)) {
    if (await claimAiSummaryWebhook(sakId)) {
      triggerAiSummaryWebhook(sakId);
    }
  }

  if (!opts?.skipBackgroundIngest) {
    void ingestSakDocuments(sakId, detail).catch((error) => {
      console.warn('[document-ingest] Failed during cache refresh:', error);
    });
  }

  return detail;
}

async function updateAiSummarySource(
  service: ReturnType<typeof getServiceSupabase>,
  sakId: string,
  detail: StortingetSakDetail,
  fallback: { title?: string | null; summary?: string | null },
) {
  const { data: documents } = await service
    .from('stortinget_issue_documents')
    .select('document_id, title, document_type, text_excerpt, source_url')
    .eq('issue_id', sakId)
    .order('fetched_at', { ascending: false })
    .limit(6);

  const { data: chunks } = await service
    .from('document_chunks')
    .select('document_id, chunk_index, content')
    .eq('issue_id', sakId)
    .order('chunk_index', { ascending: true })
    .limit(16);

  return buildAiSummarySource({
    issueId: sakId,
    title: fallback.title,
    summary: fallback.summary,
    detail,
    documents: (documents ?? []) as AiSummaryDocumentSource[],
    chunks: (chunks ?? []) as AiSummaryChunkSource[],
  });
}

export async function refreshStalePendingSakDetails(limit = 10): Promise<number> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return 0;
  }

  const service = getServiceSupabase();
  const staleBefore = new Date(Date.now() - DETAIL_CACHE_MAX_AGE_MS).toISOString();

  const { data: rows, error } = await service
    .from('stortinget_issues')
    .select('id')
    .eq('status', 'pending')
    .or(`last_synced_at.lt.${staleBefore},ferdigbehandlet.is.null,detail_json.is.null`)
    .order('last_synced_at', { ascending: true, nullsFirst: true })
    .limit(limit);

  if (error || !rows?.length) {
    return 0;
  }

  let refreshed = 0;
  for (const row of rows) {
    const detail = await refreshSakDetailCache(String(row.id));
    if (detail) refreshed += 1;
  }

  return refreshed;
}