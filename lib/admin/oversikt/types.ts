import type { EditorialQueueContentType } from '@/lib/admin/redaksjonspult/types';
import type { SystemHealthRybbit, SystemHealthSnapshot } from '@/lib/admin/system-health/types';

export type AdminOversiktDraftTypeSummary = {
  contentType: EditorialQueueContentType;
  label: string;
  pendingCount: number;
  nextHref: string | null;
  nextTitle: string | null;
};

export type AdminOversiktPersonvernAlert = {
  id: string;
  createdAt: string;
  deadlineLabel: string | null;
  daysUntilDeadline: number;
  overdue: boolean;
  href: string;
};

export type AdminOversiktVoteActivity = {
  status: 'ready' | 'unavailable';
  last24Hours: number | null;
  last7Days: number | null;
};

export type AdminOversiktRybbitActivity = {
  last24Hours: SystemHealthRybbit;
  last7Days: SystemHealthRybbit;
};

export type AdminOversiktPayload = {
  updatedAt: string;
  drafts: {
    status: 'ready' | 'unavailable';
    items: AdminOversiktDraftTypeSummary[];
    totalPending: number;
  };
  health: SystemHealthSnapshot;
  rybbit: AdminOversiktRybbitActivity;
  votes: AdminOversiktVoteActivity;
  personvern: {
    status: 'ready' | 'unavailable';
    alerts: AdminOversiktPersonvernAlert[];
  };
};