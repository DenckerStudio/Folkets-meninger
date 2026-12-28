import 'server-only';

import { listAiSummariesForReview } from '@/lib/admin/ai-summary-review';
import { parseEditorialQueueItemKey, parseOversettelseQueueContentId } from '@/lib/admin/redaksjonspult/types';
import { submitAdminContentFeedback } from '@/lib/content-feedback/submit-admin-feedback';
import { listIssueTranslationsForAdmin } from '@/lib/issue-translations/admin-service';
import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';

export type GodkjenningBatchItemResult =
  | { key: string; ok: true; skipped?: true; reason?: string }
  | { key: string; ok: false; error: string };

export type GodkjenningBatchResult = {
  okCount: number;
  skippedCount: number;
  failed: GodkjenningBatchItemResult[];
};

function parseBatchKeys(raw: string[]): string[] {
  const keys = new Set<string>();
  for (const entry of raw) {
    const trimmed = entry.trim();
    if (trimmed) keys.add(trimmed);
  }
  return [...keys];
}

async function batchApproveSummary(
  adminUserId: string,
  issueId: string,
): Promise<GodkjenningBatchItemResult> {
  const key = `sammendrag:${issueId}`;
  const summaries = await listAiSummariesForReview(200);
  const row = summaries.find((item) => item.issueId === issueId);
  if (!row) {
    return { key, ok: false, error: 'Fant ikke sammendraget.' };
  }
  if (row.reviewLookupOk && row.reviewMark === 'approve') {
    return { key, ok: true, skipped: true, reason: 'Allerede godkjent' };
  }
  if (row.reviewLookupOk && row.reviewMark != null && row.reviewMark !== 'approve') {
    return {
      key,
      ok: true,
      skipped: true,
      reason: 'Manuell vurdering finnes — hoppet over',
    };
  }

  const result = await submitAdminContentFeedback(adminUserId, {
    content_type: 'ai_summary',
    content_id: issueId,
    verdict: 'approve',
    aspects: {},
    reason_tags: [],
    note: null,
    scheduled_publish_at: null,
  });
  if (!result.ok) {
    return { key, ok: false, error: result.error };
  }
  return { key, ok: true };
}

async function batchApproveTranslation(
  issueId: string,
  lang: 'nn' | 'en',
): Promise<GodkjenningBatchItemResult> {
  const key = `oversettelse:${issueId}:${lang}`;
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('issue_translations')
    .select('published, machine_translated, title, summary')
    .eq('issue_id', issueId)
    .eq('lang', lang)
    .maybeSingle();

  if (error) {
    logPostgrestError('[godkjenning/batch] translation lookup', error);
    return { key, ok: false, error: 'Kunne ikke lese oversettelsen.' };
  }
  if (!data) {
    return { key, ok: false, error: 'Fant ikke oversettelsen.' };
  }
  if (data.published === true) {
    return { key, ok: true, skipped: true, reason: 'Allerede godkjent' };
  }

  const { error: updateError } = await service
    .from('issue_translations')
    .update({
      published: true,
      queue_rejected_at: null,
      queue_rejected_fingerprint: null,
    })
    .eq('issue_id', issueId)
    .eq('lang', lang);

  if (updateError) {
    logPostgrestError('[godkjenning/batch] translation publish', updateError);
    return { key, ok: false, error: 'Kunne ikke godkjenne oversettelsen.' };
  }

  return { key, ok: true };
}

export async function runGodkjenningBatchApprove(
  adminUserId: string,
  keys: string[],
): Promise<GodkjenningBatchResult> {
  const uniqueKeys = parseBatchKeys(keys);
  const failed: GodkjenningBatchItemResult[] = [];
  let okCount = 0;
  let skippedCount = 0;

  const translations = await listIssueTranslationsForAdmin().catch(() => []);
  const translationPublished = new Map<string, boolean>(
    translations.map((row) => [`${row.issueId}:${row.lang}`, row.published]),
  );

  for (const key of uniqueKeys) {
    const parsed = parseEditorialQueueItemKey(key);
    if (!parsed) {
      failed.push({ key, ok: false, error: 'Ugyldig utkastnøkkel.' });
      continue;
    }

    try {
      if (parsed.contentType === 'sammendrag') {
        const mark = await batchApproveSummary(adminUserId, parsed.contentId);
        if (!mark.ok) {
          failed.push(mark);
        } else if (mark.skipped) {
          skippedCount += 1;
        } else {
          okCount += 1;
        }
        continue;
      }

      if (parsed.contentType === 'oversettelse') {
        const parts = parseOversettelseQueueContentId(parsed.contentId);
        if (!parts) {
          failed.push({ key, ok: false, error: 'Ugyldig oversettelses-id.' });
          continue;
        }
        const mapKey = `${parts.issueId}:${parts.lang}`;
        if (translationPublished.get(mapKey) === true) {
          skippedCount += 1;
          continue;
        }
        const mark = await batchApproveTranslation(parts.issueId, parts.lang);
        if (!mark.ok) {
          failed.push(mark);
        } else if (mark.skipped) {
          skippedCount += 1;
        } else {
          okCount += 1;
        }
        continue;
      }

      failed.push({
        key,
        ok: false,
        error: 'Batch-godkjenning støttes bare for sammendrag og oversettelser.',
      });
    } catch {
      failed.push({ key, ok: false, error: 'Uventet feil under batch.' });
    }
  }

  return { okCount, skippedCount, failed };
}