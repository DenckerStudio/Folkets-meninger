export const SYSTEM_HEALTH_FETCH_TIMEOUT_MS = 5_000;

export type SystemHealthServiceStatus = 'not_configured' | 'unavailable' | 'ready';

export type SystemHealthN8nRecentRun = {
  id: string;
  status: string;
  startedAt: string | null;
  stoppedAt: string | null;
  workflowId: string | null;
};

export type SystemHealthN8nReady = {
  status: 'ready';
  adminUrl: string;
  failedLast24Hours: number;
  failedCountCapped: boolean;
  recentRuns: SystemHealthN8nRecentRun[];
};

export type SystemHealthN8n = SystemHealthN8nReady | { status: 'not_configured' | 'unavailable' | 'empty_scope' | 'incomplete_scope' };

export type SystemHealthGlitchTipReady = {
  status: 'ready';
  adminUrl: string;
  unresolvedIssues: number;
  unresolvedCountCapped: boolean;
};

export type SystemHealthGlitchTip =
  | SystemHealthGlitchTipReady
  | { status: 'not_configured' | 'unavailable' };

export type SystemHealthRybbitPeriodHours = 24 | 168;

export type SystemHealthRybbitReady = {
  status: 'ready';
  adminUrl: string;
  periodHours: SystemHealthRybbitPeriodHours;
  /** Upstream overview is requested by calendar-date boundaries, not exact rolling hours. */
  dateRange?: { startDate: string; endDate: string };
  sessions: number;
  pageviews: number;
  users: number;
};

export type SystemHealthRybbit =
  | SystemHealthRybbitReady
  | { status: 'not_configured' | 'unavailable' };

export type SystemHealthEditorialDraftsReady = {
  status: 'ready';
  href: string;
  pendingCount: number;
  cmsConfigured: boolean;
};

export type SystemHealthEditorialDrafts =
  | SystemHealthEditorialDraftsReady
  | { status: 'not_configured' | 'unavailable' };

export type SystemHealthUptimeKumaReady = {
  status: 'ready';
  adminUrl: string;
  /** Når false: admin-URL er satt, men statusside-slug mangler — ikke vis grønt «alt ok». */
  statusPageLinked: boolean;
  monitorsTotal: number | null;
  monitorsDown: number | null;
  summary: string;
};

export type SystemHealthUptimeKuma =
  | SystemHealthUptimeKumaReady
  | { status: 'not_configured' | 'unavailable'; adminUrl?: string };

export type SystemHealthLocalAiReady = {
  status: 'ready';
  model: string;
  modelAvailable: boolean;
  summary: string;
};

export type SystemHealthLocalAi =
  | SystemHealthLocalAiReady
  | { status: 'not_configured' | 'unavailable'; model?: string };

export type SystemHealthSnapshot = {
  updatedAt: string;
  n8n: SystemHealthN8n;
  glitchtip: SystemHealthGlitchTip;
  rybbit: SystemHealthRybbit;
  editorialDrafts: SystemHealthEditorialDrafts;
  uptimeKuma: SystemHealthUptimeKuma;
  localAi: SystemHealthLocalAi;
};