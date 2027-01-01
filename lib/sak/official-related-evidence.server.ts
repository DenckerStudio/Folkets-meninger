import 'server-only';
import { getServiceSupabase } from '@/lib/supabase';
import type { StortingetSakDetail } from '@/lib/stortinget';
import {
  bindOfficialSourcePassages, exactOfficialCaseTitle, officialPrimaryRefs, type OfficialRelatedEvidence,
} from './official-related-evidence';

/** Read already ingested primary publication material only; do not trigger ingestion or AI. */
export async function loadOfficialRelatedEvidence(
  issueId: string,
  detail: StortingetSakDetail,
): Promise<OfficialRelatedEvidence | null> {
  const officialTitle = exactOfficialCaseTitle(issueId, detail.id, detail.tittel);
  if (!officialTitle) return null;
  const context: OfficialRelatedEvidence = { issueId, officialTitle, passages: [] };
  const refs = officialPrimaryRefs(issueId, detail);
  if (!refs.length) return context;
  try {
    const service = getServiceSupabase();
    const ids = refs.map(ref => ref.id);
    const [documents, chunks] = await Promise.all([
      service.from('stortinget_issue_documents')
        .select('issue_id,document_id,source_url,ingest_status,content_hash,text_excerpt')
        .eq('issue_id', issueId).in('document_id', ids)
        .limit(3).abortSignal(AbortSignal.timeout(2500)),
      service.from('document_chunks')
        .select('issue_id,document_id,hearing_document_id,content,metadata')
        .eq('issue_id', issueId).in('document_id', ids).is('hearing_document_id', null)
        .order('document_id').order('chunk_index')
        .limit(48).abortSignal(AbortSignal.timeout(2500)),
    ]);
    if (documents.error || chunks.error || !Array.isArray(documents.data) || !Array.isArray(chunks.data)) return context;
    return { ...context, passages: bindOfficialSourcePassages({
      issueId, refs, documents: documents.data, chunks: chunks.data,
    }) };
  } catch {
    return context;
  }
}
