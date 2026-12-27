import { logPostgrestError } from '@/lib/admin/postgrest-error';
import type { AdminSiteFeedbackListQuery } from '@/lib/admin/site-feedback/schemas';
import { siteFeedbackStatusForWorkflow } from '@/lib/admin/henvendelser/workflow-status';
import type { SiteFeedbackAdminRow, SiteFeedbackListResult } from '@/lib/admin/site-feedback/types';
import type { SiteFeedbackStatus } from '@/lib/admin/site-feedback/constants';
import { getServiceSupabase } from '@/lib/supabase';

function normalizeRow(row: Record<string, unknown>): SiteFeedbackAdminRow | null {
  const id = typeof row.id === 'string' ? row.id : '';
  const created_at = typeof row.created_at === 'string' ? row.created_at : '';
  const email = typeof row.email === 'string' ? row.email : '';
  const category = row.category;
  const message = typeof row.message === 'string' ? row.message : '';
  const status = row.status;
  if (!id || !created_at || !email || !message) return null;
  return {
    id,
    created_at,
    name: typeof row.name === 'string' ? row.name : null,
    email,
    category: category as SiteFeedbackAdminRow['category'],
    message,
    page_path: typeof row.page_path === 'string' ? row.page_path : null,
    status: status as SiteFeedbackAdminRow['status'],
    handled_at: typeof row.handled_at === 'string' ? row.handled_at : null,
    handled_by: typeof row.handled_by === 'string' ? row.handled_by : null,
    suggested_category:
      typeof row.suggested_category === 'string' ? row.suggested_category : null,
    suggested_duplicate_of:
      typeof row.suggested_duplicate_of === 'string' ? row.suggested_duplicate_of : null,
    suggested_spam: typeof row.suggested_spam === 'boolean' ? row.suggested_spam : null,
    suggested_privacy_flag:
      typeof row.suggested_privacy_flag === 'boolean' ? row.suggested_privacy_flag : null,
    suggestion_model:
      typeof row.suggestion_model === 'string' ? row.suggestion_model : null,
    suggested_at: typeof row.suggested_at === 'string' ? row.suggested_at : null,
  };
}

export async function countSiteFeedbackNy(): Promise<number> {
  const service = getServiceSupabase();
  const { count, error } = await service
    .from('site_feedback')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'ny');
  if (error) {
    logPostgrestError('[admin/innspill] ny count failed', error);
    return 0;
  }
  return count ?? 0;
}

export async function listSiteFeedbackForAdmin(
  query: Required<Pick<AdminSiteFeedbackListQuery, 'page' | 'pageSize'>> &
    Pick<AdminSiteFeedbackListQuery, 'status' | 'category' | 'workflow'>,
): Promise<SiteFeedbackListResult> {
  const service = getServiceSupabase();
  const page = query.page;
  const pageSize = query.pageSize;
  let builder = service.from('site_feedback').select('*', { count: 'exact' });

  const workflowStatus =
    query.workflow && query.workflow !== 'all' ? siteFeedbackStatusForWorkflow(query.workflow) : null;
  if (workflowStatus && workflowStatus !== 'all') {
    builder = builder.eq('status', workflowStatus);
  } else if (query.status && query.status !== 'all') {
    builder = builder.eq('status', query.status);
  }
  if (query.category && query.category !== 'all') {
    builder = builder.eq('category', query.category);
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, error, count } = await builder
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) {
    logPostgrestError('[admin/innspill] list failed', error);
    throw error;
  }

  const items: SiteFeedbackAdminRow[] = [];
  for (const row of data ?? []) {
    const normalized = normalizeRow(row as Record<string, unknown>);
    if (normalized) items.push(normalized);
  }

  return {
    items,
    page,
    pageSize,
    total: count ?? items.length,
  };
}

export async function getSiteFeedbackForAdminById(id: string): Promise<SiteFeedbackAdminRow | null> {
  const service = getServiceSupabase();
  const { data, error } = await service.from('site_feedback').select('*').eq('id', id).maybeSingle();
  if (error) {
    logPostgrestError('[admin/innspill] get failed', error);
    throw error;
  }
  if (!data) return null;
  return normalizeRow(data as Record<string, unknown>);
}

export async function updateSiteFeedbackStatus(
  id: string,
  status: SiteFeedbackStatus,
  adminUserId: string,
): Promise<SiteFeedbackAdminRow | null> {
  const service = getServiceSupabase();
  const patch: Record<string, unknown> = { status };
  if (status === 'ny') {
    patch.handled_at = null;
    patch.handled_by = null;
  } else {
    patch.handled_at = new Date().toISOString();
    patch.handled_by = adminUserId;
  }

  const { data, error } = await service
    .from('site_feedback')
    .update(patch)
    .eq('id', id)
    .select()
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/innspill] patch failed', error);
    throw error;
  }
  if (!data) return null;
  return normalizeRow(data as Record<string, unknown>);
}