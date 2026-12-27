import type { ContactMessageAdminRow } from '@/lib/admin/contact-messages/types';
import type { SiteFeedbackAdminRow } from '@/lib/admin/site-feedback/types';
import type { AdminUserRow } from '@/lib/admin/users/types';
import type { HenvendelseWorkflowFilter } from '@/lib/admin/henvendelser/workflow-status';
import {
  contactMessageStatusesForWorkflow,
  siteFeedbackStatusForWorkflow,
} from '@/lib/admin/henvendelser/workflow-status';

function seedInnspill(): SiteFeedbackAdminRow[] {
  const now = new Date().toISOString();
  return [
  {
    id: 'e2e-innspill-1',
    created_at: now,
    name: 'E2E Test',
    email: 'e2e-innspill@example.com',
    category: 'idé',
    message: 'Kunne vi hatt flere avstemninger om klima?',
    page_path: '/innspill',
    status: 'ny',
    handled_at: null,
    handled_by: null,
    suggested_category: null,
    suggested_duplicate_of: null,
    suggested_spam: null,
    suggested_privacy_flag: null,
    suggestion_model: null,
    suggested_at: null,
  },
  {
    id: 'e2e-innspill-2',
    created_at: now,
    name: 'Personvern Test',
    email: 'personvern@example.com',
    category: 'personvern',
    message: 'Jeg vil ha innsyn i dataene mine.',
    page_path: '/personvern',
    status: 'lest',
    handled_at: null,
    handled_by: null,
    suggested_category: null,
    suggested_duplicate_of: null,
    suggested_spam: null,
    suggested_privacy_flag: true,
    suggestion_model: null,
    suggested_at: null,
  },
  ];
}

function seedKontakt(): ContactMessageAdminRow[] {
  const now = new Date().toISOString();
  return [
  {
    id: 'e2e-kontakt-1',
    created_at: now,
    updated_at: now,
    name: 'Dashbord Bruker',
    email: 'melder@example.com',
    category: 'annet',
    subject: 'Spørsmål om Stemme+',
    message: 'Hvordan oppgraderer jeg kontoen min?',
    page_url: '/dashboard/kontakt',
    status: 'ny',
    admin_notes: null,
  },
  ];
}

let innspill: SiteFeedbackAdminRow[] = seedInnspill();
let kontakt: ContactMessageAdminRow[] = seedKontakt();

const mockUser: AdminUserRow = {
  userId: 'e2e-user-1',
  email: 'melder@example.com',
  firstName: 'Dashbord',
  lastName: 'Bruker',
  displayName: 'Dashbord Bruker',
  isAdmin: false,
  subscriptionTier: 'stemme_plus',
  subscriptionStatus: 'active',
  subscriptionPeriodEnd: null,
  isDeactivated: false,
  createdAt: new Date().toISOString(),
  lastSignInAt: new Date().toISOString(),
};

export function e2eResetHenvendelserStore(): void {
  innspill = seedInnspill();
  kontakt = seedKontakt();
}

export function e2eListInnspill(args: {
  workflow: HenvendelseWorkflowFilter;
  page: number;
  pageSize: number;
}): { items: SiteFeedbackAdminRow[]; total: number } {
  const status = siteFeedbackStatusForWorkflow(args.workflow);
  const filtered =
    status === 'all' ? innspill : innspill.filter((row) => row.status === status);
  const start = (args.page - 1) * args.pageSize;
  return {
    items: filtered.slice(start, start + args.pageSize),
    total: filtered.length,
  };
}

export function e2eGetInnspillById(id: string): SiteFeedbackAdminRow | null {
  return innspill.find((item) => item.id === id) ?? null;
}

export function e2ePatchInnspill(
  id: string,
  status: SiteFeedbackAdminRow['status'],
): SiteFeedbackAdminRow | null {
  const row = innspill.find((item) => item.id === id);
  if (!row) return null;
  row.status = status;
  return row;
}

export function e2eListKontakt(args: {
  workflow: HenvendelseWorkflowFilter;
  page: number;
  pageSize: number;
}): { items: ContactMessageAdminRow[]; total: number } {
  const statuses = contactMessageStatusesForWorkflow(args.workflow);
  const filtered =
    statuses === 'all'
      ? kontakt
      : kontakt.filter((row) => statuses.includes(row.status));
  const start = (args.page - 1) * args.pageSize;
  return {
    items: filtered.slice(start, start + args.pageSize),
    total: filtered.length,
  };
}

export function e2ePatchKontakt(
  id: string,
  patch: { status?: ContactMessageAdminRow['status']; admin_notes?: string | null },
): ContactMessageAdminRow | null {
  const row = kontakt.find((item) => item.id === id);
  if (!row) return null;
  if (patch.status) row.status = patch.status;
  if (patch.admin_notes !== undefined) row.admin_notes = patch.admin_notes;
  row.updated_at = new Date().toISOString();
  return row;
}

export function e2eListUsers(): AdminUserRow[] {
  return [mockUser];
}

export function e2eGetUserDetail(userId: string) {
  if (userId !== mockUser.userId) return null;
  const email = mockUser.email?.toLowerCase() ?? '';
  return {
    user: mockUser,
    inquiries: {
      innspill: innspill.filter((row) => row.email.toLowerCase() === email),
      kontakt: kontakt.filter((row) => row.email.toLowerCase() === email),
    },
  };
}