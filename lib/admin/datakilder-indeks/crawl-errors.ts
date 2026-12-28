import 'server-only';

import { getServiceSupabase } from '@/lib/supabase';
import type { CrawlErrorRow, CrawlErrorsLoadStatus } from '@/lib/admin/datakilder-indeks/types';

function truncateTitle(value: string, max = 120): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1)}…`;
}

export type CrawlErrorsSnapshot = {
  status: CrawlErrorsLoadStatus;
  rows: CrawlErrorRow[];
  message: string | null;
};

export async function loadRecentCrawlErrors(limit = 8): Promise<CrawlErrorsSnapshot> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return {
      status: 'not_configured',
      rows: [],
      message: null,
    };
  }

  const service = getServiceSupabase();
  const perTable = Math.max(1, Math.ceil(limit / 2));

  const [hearingRes, issueRes] = await Promise.all([
    service
      .from('hearing_documents')
      .select('id, title, status, error_message, updated_at')
      .eq('status', 'failed')
      .order('updated_at', { ascending: false })
      .limit(perTable),
    service
      .from('stortinget_issue_documents')
      .select('document_id, title, ingest_status, fetched_at')
      .in('ingest_status', ['failed', 'error'])
      .order('fetched_at', { ascending: false })
      .limit(perTable),
  ]);

  if (hearingRes.error || issueRes.error) {
    return {
      status: 'error',
      rows: [],
      message: 'Kunne ikke laste nylige innhentingsfeil fra databasen.',
    };
  }

  const hearingRows: CrawlErrorRow[] = (hearingRes.data ?? []).map((row) => ({
    id: String(row.id),
    kind: 'hearing_document',
    title: truncateTitle(String(row.title ?? 'Uten tittel')),
    status: String(row.status ?? 'failed'),
    errorMessage: row.error_message ? String(row.error_message) : null,
    updatedAt: row.updated_at ? String(row.updated_at) : null,
  }));

  const issueRows: CrawlErrorRow[] = (issueRes.data ?? []).map((row) => ({
    id: String(row.document_id ?? ''),
    kind: 'issue_document',
    title: truncateTitle(String(row.title ?? row.document_id ?? 'Uten tittel')),
    status: String(row.ingest_status ?? 'failed'),
    errorMessage: null,
    updatedAt: row.fetched_at ? String(row.fetched_at) : null,
  }));

  const rows = [...hearingRows, ...issueRows]
    .sort((a, b) => {
      const aTime = a.updatedAt ? Date.parse(a.updatedAt) : 0;
      const bTime = b.updatedAt ? Date.parse(b.updatedAt) : 0;
      return bTime - aTime;
    })
    .slice(0, limit);

  return { status: 'ready', rows, message: null };
}