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

/** Upubliserte rader uten tekst behandles som avvist fra køen (tekst nullstilles, ikke slettet). */
export function issueTranslationHasQueueContent(row: {
  published: boolean;
  title: string | null;
  summary: string | null;
}): boolean {
  if (row.published) return true;
  return Boolean(row.title?.trim() || row.summary?.trim());
}

export async function listIssueTranslationsForAdmin(): Promise<IssueTranslationAdminRow[]> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('issue_translations')
    .select(
      'issue_id, lang, title, summary, machine_translated, published, model, updated_at',
    )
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
    .update({ published: true })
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
  const { data, error } = await service
    .from('issue_translations')
    .update({ title: null, summary: null, updated_at: new Date().toISOString() })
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