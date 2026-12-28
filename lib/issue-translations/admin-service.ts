import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { getServiceSupabase } from '@/lib/supabase';

export type IssueTranslationLang = 'nn' | 'en';

export type IssueTranslationAdminRow = {
  issueId: string;
  issueTitle: string | null;
  lang: IssueTranslationLang;
  title: string | null;
  summary: string | null;
  machineTranslated: boolean;
  published: boolean;
  model: string | null;
  updatedAt: string | null;
};

function parseLang(value: unknown): IssueTranslationLang | null {
  if (value === 'nn' || value === 'en') return value;
  return null;
}

export function issueTranslationHasQueueContent(row: {
  published: boolean;
  title: string | null;
  summary: string | null;
}): boolean {
  if (row.published) return false;
  return Boolean(row.title?.trim() || row.summary?.trim());
}

export async function listIssueTranslationsForAdmin(): Promise<IssueTranslationAdminRow[]> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('issue_translations')
    .select(
      'issue_id, lang, title, summary, machine_translated, published, model, updated_at, queue_rejected_at',
    )
    .eq('published', false)
    .is('queue_rejected_at', null)
    .order('updated_at', { ascending: false })
    .limit(200);

  if (error) {
    logPostgrestError('[admin/issue-translations] list failed', error);
    throw error;
  }

  const issueIds = (data ?? [])
    .map((row) => (typeof row.issue_id === 'string' ? row.issue_id : ''))
    .filter(Boolean);

  const titleById = new Map<string, string>();
  if (issueIds.length) {
    const { data: issues, error: issuesError } = await service
      .from('stortinget_issues')
      .select('id, title')
      .in('id', [...new Set(issueIds)]);
    if (issuesError) {
      logPostgrestError('[admin/issue-translations] issue titles failed', issuesError);
    } else {
      for (const issue of issues ?? []) {
        const id = typeof issue.id === 'string' ? issue.id : '';
        const title = typeof issue.title === 'string' ? issue.title.trim() : '';
        if (id && title) titleById.set(id, title);
      }
    }
  }

  const rows: IssueTranslationAdminRow[] = [];
  for (const row of data ?? []) {
    const issueId = typeof row.issue_id === 'string' ? row.issue_id : '';
    const lang = parseLang(row.lang);
    if (!issueId || !lang) continue;
    const normalized = {
      issueId,
      issueTitle: titleById.get(issueId) ?? null,
      lang,
      title: typeof row.title === 'string' ? row.title : null,
      summary: typeof row.summary === 'string' ? row.summary : null,
      machineTranslated: row.machine_translated !== false,
      published: row.published === true,
      model: typeof row.model === 'string' ? row.model : null,
      updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
    };
    if (!issueTranslationHasQueueContent(normalized)) continue;
    rows.push(normalized);
  }
  return rows;
}

export async function publishIssueTranslationForAdmin(
  issueId: string,
  lang: IssueTranslationLang,
): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('issue_translations')
    .update({
      published: true,
      queue_rejected_at: null,
      queue_rejected_fingerprint: null,
    })
    .eq('issue_id', issueId)
    .eq('lang', lang)
    .eq('published', false)
    .select('issue_id')
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/issue-translations] publish failed', error);
    return { ok: false, error: error.message };
  }
  if (!data) {
    return { ok: true, skipped: true };
  }
  return { ok: true };
}

export async function dismissIssueTranslationFromQueue(
  issueId: string,
  lang: IssueTranslationLang,
): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const service = getServiceSupabase();
  const { data: existing, error: readError } = await service
    .from('issue_translations')
    .select('issue_id, title, summary, queue_rejected_at')
    .eq('issue_id', issueId)
    .eq('lang', lang)
    .eq('published', false)
    .maybeSingle();

  if (readError) {
    logPostgrestError('[admin/issue-translations] dismiss read failed', readError);
    return { ok: false, error: readError.message };
  }
  if (!existing) {
    return { ok: true, skipped: true };
  }
  if (existing.queue_rejected_at) {
    return { ok: true, skipped: true };
  }

  const title = typeof existing.title === 'string' ? existing.title : null;
  const summary = typeof existing.summary === 'string' ? existing.summary : null;
  const { data: fingerprintRaw, error: fingerprintError } = await service.rpc(
    'issue_translation_content_fingerprint',
    { p_title: title, p_summary: summary },
  );
  if (fingerprintError) {
    logPostgrestError('[admin/issue-translations] dismiss fingerprint failed', fingerprintError);
    return { ok: false, error: fingerprintError.message };
  }
  const fingerprint = typeof fingerprintRaw === 'string' ? fingerprintRaw : null;
  if (!fingerprint) {
    return { ok: false, error: 'fingerprint_failed' };
  }
  const rejectedAt = new Date().toISOString();

  const { data, error } = await service
    .from('issue_translations')
    .update({
      queue_rejected_at: rejectedAt,
      queue_rejected_fingerprint: fingerprint,
      updated_at: rejectedAt,
    })
    .eq('issue_id', issueId)
    .eq('lang', lang)
    .eq('published', false)
    .select('issue_id')
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/issue-translations] dismiss failed', error);
    return { ok: false, error: error.message };
  }
  if (!data) {
    return { ok: true, skipped: true };
  }
  return { ok: true };
}