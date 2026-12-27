import type { GodkjenningPendingBucket } from '@/lib/admin/godkjenning/pending-count';
import type { SystemHealthRybbit, SystemHealthSnapshot } from '@/lib/admin/system-health/types';

export type AdminOversiktDraftTypeSummary = GodkjenningPendingBucket;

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