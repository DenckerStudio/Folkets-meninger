import { logPostgrestError } from '@/lib/admin/postgrest-error';
import type { ContactMessageStatus } from '@/lib/admin/contact-messages/constants';
import type { AdminContactMessageListQuery } from '@/lib/admin/contact-messages/schemas';
import { contactMessageStatusesForWorkflow } from '@/lib/admin/henvendelser/workflow-status';
import type { ContactMessageAdminRow, ContactMessageListResult } from '@/lib/admin/contact-messages/types';
import { getServiceSupabase } from '@/lib/supabase';

function normalizeRow(row: Record<string, unknown>): ContactMessageAdminRow | null {
  const id = typeof row.id === 'string' ? row.id : '';
  const created_at = typeof row.created_at === 'string' ? row.created_at : '';
  const updated_at = typeof row.updated_at === 'string' ? row.updated_at : created_at;
  const name = typeof row.name === 'string' ? row.name : '';
  const email = typeof row.email === 'string' ? row.email : '';
  const message = typeof row.message === 'string' ? row.message : '';
  const category = row.category;
  const status = row.status;
  if (!id || !created_at || !name || !email || !message) return null;
  return {
    id,
    created_at,
    updated_at,
    name,
    email,
    category: category as ContactMessageAdminRow['category'],
    subject: typeof row.subject === 'string' ? row.subject : null,
    message,
    page_url: typeof row.page_url === 'string' ? row.page_url : null,
    status: status as ContactMessageAdminRow['status'],
    admin_notes: typeof row.admin_notes === 'string' ? row.admin_notes : null,
  };
}

export async function countContactMessagesNy(): Promise<number> {
  const service = getServiceSupabase();
  const { count, error } = await service
    .from('contact_messages')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'ny');
  if (error) {
    logPostgrestError('[admin/kontakt] ny count failed', error);
    return 0;
  }
  return count ?? 0;
}

export async function listContactMessagesForAdmin(
  query: Required<Pick<AdminContactMessageListQuery, 'page' | 'pageSize'>> &
    Pick<AdminContactMessageListQuery, 'status' | 'workflow'>,
): Promise<ContactMessageListResult> {
  const service = getServiceSupabase();
  const page = query.page;
  const pageSize = query.pageSize;
  let builder = service.from('contact_messages').select('*', { count: 'exact' });

  const workflowStatuses =
    query.workflow && query.workflow !== 'all'
      ? contactMessageStatusesForWorkflow(query.workflow)
      : null;
  if (workflowStatuses && workflowStatuses !== 'all') {
    builder = builder.in('status', workflowStatuses);
  } else if (query.status && query.status !== 'all') {
    builder = builder.eq('status', query.status);
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, error, count } = await builder
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) {
    logPostgrestError('[admin/kontakt] list failed', error);
    throw error;
  }

  const items: ContactMessageAdminRow[] = [];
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

export async function updateContactMessageAdmin(
  id: string,
  patch: { status?: ContactMessageStatus; admin_notes?: string | null },
): Promise<ContactMessageAdminRow | null> {
  const service = getServiceSupabase();
  const dbPatch: Record<string, unknown> = {};
  if (patch.status !== undefined) {
    dbPatch.status = patch.status;
  }
  if (patch.admin_notes !== undefined) {
    dbPatch.admin_notes = patch.admin_notes;
  }
  if (Object.keys(dbPatch).length === 0) {
    return null;
  }

  const { data, error } = await service
    .from('contact_messages')
    .update(dbPatch)
    .eq('id', id)
    .select()
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/kontakt] patch failed', error);
    throw error;
  }
  if (!data) return null;
  return normalizeRow(data as Record<string, unknown>);
}