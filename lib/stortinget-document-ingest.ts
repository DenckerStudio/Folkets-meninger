import { parseSakDocuments, type SakDocumentRef } from '@/lib/stortinget-documents';
import type { StortingetSakDetail } from '@/lib/stortinget';
import { getServiceSupabase } from '@/lib/supabase';

export type { SakDocumentRef };

export async function getSakDocumentsWithStatus(
  issueId: string,
  detail: StortingetSakDetail | null | undefined
) {
  const parsed = parseSakDocuments(detail);
  if (parsed.length === 0) return [];

  let service: ReturnType<typeof getServiceSupabase> | null = null;
  try {
    service = getServiceSupabase();
  } catch {
    service = null;
  }

  if (!service) {
    return parsed.map((doc) => ({ ...doc, ingestStatus: doc.viewable ? 'pending' : 'external_only' }));
  }

  const { data: rows } = await service
    .from('stortinget_issue_documents')
    .select('document_id, ingest_status')
    .eq('issue_id', issueId);

  const statusById = new Map((rows ?? []).map((row) => [row.document_id, row.ingest_status]));

  return parsed.map((doc) => ({
    ...doc,
    ingestStatus: statusById.get(doc.id) ?? (doc.viewable ? 'pending' : 'external_only'),
  }));
}