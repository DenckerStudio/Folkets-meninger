export type DriftIntegrationStatus = 'not_configured' | 'unavailable' | 'ready';

export type DriftUptimeMonitorRow = {
  id: string;
  name: string;
  status: 'up' | 'down' | 'pending' | 'maintenance' | 'unknown';
  pingMs: number | null;
  historyHref: string | null;
};

export type DriftUptimePayload =
  | { status: 'not_configured' }
  | { status: 'unavailable'; message: string }
  | {
      status: 'ready';
      adminUrl: string;
      statusPageLinked: boolean;
      monitors: DriftUptimeMonitorRow[];
    };

export type GlitchTipProjectFilter = 'alle' | 'fm-web' | 'fm-admin';

export type DriftGlitchTipIssue = {
  id: string;
  title: string;
  culprit: string | null;
  lastSeen: string | null;
  eventCount: number;
  userCount: number;
  projectSlug: string | null;
  projectLabel: string;
  status: string;
};

export type DriftGlitchTipIssuesPayload =
  | { status: 'not_configured' }
  | { status: 'unavailable'; message: string }
  | { status: 'ready'; adminUrl: string; issues: DriftGlitchTipIssue[] };

export type DriftN8nRunRow = {
  id: string;
  status: string;
  startedAt: string | null;
  stoppedAt: string | null;
  errorMessage: string | null;
};

export type DriftN8nWorkflowRow = {
  id: string;
  name: string;
  active: boolean;
  folderName: string | null;
  latestRun: DriftN8nRunRow | null;
  canManualRerun: boolean;
};

export type DriftN8nAutomationsPayload =
  | { status: 'not_configured' }
  | { status: 'unavailable'; message: string }
  | {
      status: 'ready';
      adminUrl: string;
      workflows: DriftN8nWorkflowRow[];
    };

export type DriftGpuSnapshot = {
  name: string;
  vramUsedMiB: number | null;
  vramTotalMiB: number | null;
  temperatureC: number | null;
};

export type DriftBeszelHostRow = {
  id: string;
  name: string;
  status: string;
  cpuPercent: number | null;
  ramUsedPercent: number | null;
  ramUsedGiB: number | null;
  ramTotalGiB: number | null;
  diskUsedPercent: number | null;
};

export type DriftBeszelPayload =
  | { status: 'not_configured'; message: string }
  | { status: 'unavailable'; message: string }
  | {
      status: 'ready';
      adminUrl: string;
      hosts: DriftBeszelHostRow[];
    };

export type DriftGpuPayload =
  | { status: 'not_configured'; message: string }
  | { status: 'unavailable'; message: string }
  | { status: 'ready'; gpus: DriftGpuSnapshot[] };

export type DriftLocalAiModelRow = {
  id: string;
  label: string;
  configured: boolean;
  available: boolean;
  latencyMs: number | null;
};

export type DriftLocalAiPayload =
  | { status: 'not_configured' }
  | { status: 'unavailable'; message: string }
  | {
      status: 'ready';
      models: DriftLocalAiModelRow[];
      summaryQueuePending: number | null;
      embeddingQueuePending: number | null;
      pipelineHealthError: boolean;
      canRescoreInbox: boolean;
    };

export type DriftServiceCard = {
  id: string;
  label: string;
  description: string;
  dozzleHref: string | null;
  externalAdminHref: string | null;
};