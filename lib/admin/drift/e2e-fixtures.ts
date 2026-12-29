import type {
  DriftBeszelPayload,
  DriftGlitchTipIssuesPayload,
  DriftGpuPayload,
  DriftLocalAiPayload,
  DriftN8nAutomationsPayload,
  DriftUptimePayload,
} from '@/lib/admin/drift/types';

export const adminDriftE2eUptime: DriftUptimePayload = {
  status: 'ready',
  adminUrl: 'https://uptime.example.test',
  statusPageLinked: true,
  monitors: [
    {
      id: '1',
      name: 'fm-web',
      status: 'up',
      pingMs: 42,
      historyHref: 'https://uptime.example.test/dashboard/1',
    },
    {
      id: '2',
      name: 'fm-admin',
      status: 'down',
      pingMs: null,
      historyHref: 'https://uptime.example.test/dashboard/2',
    },
  ],
};

export const adminDriftE2eGlitchtip: DriftGlitchTipIssuesPayload = {
  status: 'ready',
  adminUrl: 'https://glitch.example.test',
  issues: [
    {
      id: 'issue-e2e-1',
      title: 'Testfeil i admin',
      culprit: 'admin/page.tsx',
      lastSeen: '2026-12-27T10:00:00.000Z',
      eventCount: 12,
      userCount: 4,
      projectSlug: 'fm-admin',
      projectLabel: 'fm-admin',
      status: 'unresolved',
    },
  ],
};

export const adminDriftE2eN8n: DriftN8nAutomationsPayload = {
  status: 'ready',
  adminUrl: 'https://n8n.example.test',
  workflows: [
    {
      id: 'wf-sync-1',
      name: 'AI-sammendrag backfill',
      active: true,
      folderName: 'Folkets Meninger',
      latestRun: {
        id: 'exec-1',
        status: 'success',
        startedAt: '2026-12-27T09:00:00.000Z',
        stoppedAt: '2026-12-27T09:05:00.000Z',
        errorMessage: null,
      },
      canManualRerun: false,
    },
  ],
};

export const adminDriftE2eBeszel: DriftBeszelPayload = {
  status: 'ready',
  adminUrl: 'https://beszel.example.test',
  hosts: [
    {
      id: 'host-1',
      name: 'klever',
      status: 'up',
      cpuPercent: 23,
      ramUsedPercent: 42,
      ramUsedGiB: null,
      ramTotalGiB: null,
      diskUsedPercent: 55,
    },
  ],
};

export const adminDriftE2eGpu: DriftGpuPayload = {
  status: 'ready',
  gpus: [
    {
      name: 'RTX 3060',
      vramUsedMiB: 2048,
      vramTotalMiB: 12288,
      temperatureC: 62,
    },
    {
      name: 'RTX 3080',
      vramUsedMiB: 4096,
      vramTotalMiB: 10240,
      temperatureC: 58,
    },
  ],
};

export const adminDriftE2eBeszelFailure: DriftBeszelPayload = {
  status: 'unavailable',
  message: 'Beszel utilgjengelig i test.',
};

export const adminDriftE2eLocalAi: DriftLocalAiPayload = {
  status: 'ready',
  models: [
    {
      id: 'ollama',
      label: 'Ollama',
      configured: true,
      available: true,
      latencyMs: 180,
    },
    {
      id: 'llama-server',
      label: 'llama-server',
      configured: false,
      available: false,
      latencyMs: null,
    },
    {
      id: 'ollama-embed-cpu',
      label: 'ollama-embed-cpu',
      configured: true,
      available: true,
      latencyMs: 95,
    },
  ],
  summaryQueuePending: 3,
  embeddingQueuePending: 7,
  pipelineHealthError: false,
  canRescoreInbox: true,
};

/** Personlig-mappe workflow — skal avvises av produksjons-API (403/404), brukes i e2e. */
export const adminDriftE2eExcludedWorkflowId = 'wf-personlig-secret';