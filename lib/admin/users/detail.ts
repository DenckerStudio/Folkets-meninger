import 'server-only';

import { e2eGetUserDetail } from '@/lib/admin/henvendelser/e2e-store';
import { isBrukereDetailE2eMode } from '@/lib/admin/henvendelser/e2e-mode';
import type { ContactMessageAdminRow } from '@/lib/admin/contact-messages/types';
import type { SiteFeedbackAdminRow } from '@/lib/admin/site-feedback/types';
import {
  emailMatchesInquiry,
  inquiryEmailLookupValues,
  normalizeInquiryEmail,
} from '@/lib/admin/users/email-inquiry-match';
import { getAdminUserById } from '@/lib/admin/users/service';
import { getStemmePlusSupportSnapshot } from '@/lib/admin/users/stemme-plus-support-snapshot';
import type { AdminUserRow } from '@/lib/admin/users/types';
import type { StemmePlusSupportSnapshot } from '@/lib/admin/users/stemme-plus-support-snapshot';
import { getServiceSupabase } from '@/lib/supabase';

export type AdminUserInquiries = {
  innspill: SiteFeedbackAdminRow[];
  kontakt: ContactMessageAdminRow[];
};

export type AdminUserDetail = {
  user: AdminUserRow;
  inquiries: AdminUserInquiries;
  activity: {
    pollVotesApprox: number | null;
    opinionsApprox: number | null;
  };
  stemmePlusSupport: StemmePlusSupportSnapshot;
};

async function fetchInquiriesByEmail(email: string): Promise<AdminUserInquiries> {
  const normalized = normalizeInquiryEmail(email);
  if (!normalized) {
    return { innspill: [], kontakt: [] };
  }

  if (isBrukereDetailE2eMode()) {
    const detail = e2eGetUserDetail('e2e-user-1');
    return detail?.inquiries ?? { innspill: [], kontakt: [] };
  }

  const service = getServiceSupabase();
  const lookupValues = inquiryEmailLookupValues(email);
  const emailOrFilter =
    lookupValues.length === 1
      ? null
      : lookupValues.map((value) => `email.eq.${value}`).join(',');

  const innspillQuery = service.from('site_feedback').select('*').order('created_at', {
    ascending: false,
  });
  const kontaktQuery = service.from('contact_messages').select('*').order('created_at', {
    ascending: false,
  });

  const [innspillRes, kontaktRes] = await Promise.all([
    (lookupValues.length === 1
      ? innspillQuery.eq('email', lookupValues[0]!)
      : innspillQuery.or(emailOrFilter!)
    ).limit(50),
    (lookupValues.length === 1
      ? kontaktQuery.eq('email', lookupValues[0]!)
      : kontaktQuery.or(emailOrFilter!)
    ).limit(50),
  ]);

  const innspill: SiteFeedbackAdminRow[] = [];
  for (const raw of innspillRes.data ?? []) {
    const row = raw as Record<string, unknown>;
    if (typeof row.id !== 'string') continue;
    if (typeof row.email !== 'string' || !emailMatchesInquiry(row.email, normalized)) continue;
    innspill.push({
      id: row.id,
      created_at: String(row.created_at ?? ''),
      name: typeof row.name === 'string' ? row.name : null,
      email: String(row.email ?? ''),
      category: row.category as SiteFeedbackAdminRow['category'],
      message: String(row.message ?? ''),
      page_path: typeof row.page_path === 'string' ? row.page_path : null,
      status: row.status as SiteFeedbackAdminRow['status'],
      handled_at: typeof row.handled_at === 'string' ? row.handled_at : null,
      handled_by: typeof row.handled_by === 'string' ? row.handled_by : null,
      suggested_category: typeof row.suggested_category === 'string' ? row.suggested_category : null,
      suggested_duplicate_of:
        typeof row.suggested_duplicate_of === 'string' ? row.suggested_duplicate_of : null,
      suggested_spam: typeof row.suggested_spam === 'boolean' ? row.suggested_spam : null,
      suggested_privacy_flag:
        typeof row.suggested_privacy_flag === 'boolean' ? row.suggested_privacy_flag : null,
      suggestion_model: typeof row.suggestion_model === 'string' ? row.suggestion_model : null,
      suggested_at: typeof row.suggested_at === 'string' ? row.suggested_at : null,
    });
  }

  const kontakt: ContactMessageAdminRow[] = [];
  for (const raw of kontaktRes.data ?? []) {
    const row = raw as Record<string, unknown>;
    if (typeof row.id !== 'string') continue;
    if (typeof row.email !== 'string' || !emailMatchesInquiry(row.email, normalized)) continue;
    kontakt.push({
      id: row.id,
      created_at: String(row.created_at ?? ''),
      updated_at: String(row.updated_at ?? row.created_at ?? ''),
      name: String(row.name ?? ''),
      email: String(row.email ?? ''),
      category: row.category as ContactMessageAdminRow['category'],
      subject: typeof row.subject === 'string' ? row.subject : null,
      message: String(row.message ?? ''),
      page_url: typeof row.page_url === 'string' ? row.page_url : null,
      status: row.status as ContactMessageAdminRow['status'],
      admin_notes: typeof row.admin_notes === 'string' ? row.admin_notes : null,
    });
  }

  return {
    innspill: innspill.slice(0, 20),
    kontakt: kontakt.slice(0, 20),
  };
}

export async function getAdminUserDetail(
  adminUserId: string,
  targetUserId: string,
): Promise<AdminUserDetail | null> {
  if (isBrukereDetailE2eMode()) {
    const e2e = e2eGetUserDetail(targetUserId);
    if (!e2e) return null;
    return {
      user: e2e.user,
      inquiries: e2e.inquiries,
      activity: { pollVotesApprox: 3, opinionsApprox: 1 },
      stemmePlusSupport: {
        pool: null,
        breakdown: { monthlyNok: 120, oneTimeNok: 50 },
        dataMissing: false,
      },
    };
  }

  const user = await getAdminUserById(adminUserId, targetUserId);
  if (!user) return null;

  const inquiries = user.email ? await fetchInquiriesByEmail(user.email) : { innspill: [], kontakt: [] };

  const stemmePlusSupport =
    user.subscriptionTier === 'stemme_plus'
      ? await getStemmePlusSupportSnapshot()
      : { pool: null, breakdown: null, dataMissing: false };

  let pollVotesApprox: number | null = null;
  let opinionsApprox: number | null = null;
  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    const service = getServiceSupabase();
    const [{ count: votes }, { count: opinions }] = await Promise.all([
      service
        .from('poll_vote_receipts')
        .select('poll_id', { count: 'exact', head: true })
        .eq('user_id', targetUserId),
      service
        .from('citizen_opinions')
        .select('id', { count: 'exact', head: true })
        .eq('author_user_id', targetUserId),
    ]);
    pollVotesApprox = votes ?? 0;
    opinionsApprox = opinions ?? 0;
  }

  return {
    user,
    inquiries,
    activity: { pollVotesApprox, opinionsApprox },
    stemmePlusSupport,
  };
}