import { z } from 'zod';
import { classifyN8nWorkflowForDrift } from '@/lib/admin/drift/n8n-folkets-filter';
import { isN8nWorkflowIdAllowedInDrift } from '@/lib/admin/drift/n8n-folkets-workflow-allowlist';
import { SYSTEM_HEALTH_FETCH_TIMEOUT_MS } from '@/lib/admin/system-health/types';
import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';
import type { SystemHealthN8n } from '@/lib/admin/system-health/types';

const DEFAULT_N8N_ADMIN_URL = 'https://n8n.heyklever.app';

const MAX_PAGES = 20;
const pageSchema = z.object({
  data: z.array(z.unknown()),
  nextCursor: z.string().nullish(),
});
const id = z.union([z.string().regex(/^\S+$/), z.number().int()]).transform(String);
const executionKey = z.object({ workflowId: id });
const workflowSchema = z.object({
  id,
  name: z.string().nullish(),
  isArchived: z.boolean().optional(),
  parentFolder: z.object({ name: z.string().nullish() }).nullish(),
  folderName: z.string().nullish(),
  tags: z.array(z.object({ name: z.string() })).nullish(),
});
const executionSchema = executionKey.extend({
  id,
  status: z.string().min(1),
  startedAt: z.iso.datetime({ offset: true }),
  stoppedAt: z.iso.datetime({ offset: true }).nullable().default(null),
});

function readN8nApiBaseUrl(): string | null {
  const fromEnv = process.env.N8N_API_URL?.trim() || process.env.N8N_ADMIN_URL?.trim();
  const validated = validateAdminToolUrl(fromEnv ?? DEFAULT_N8N_ADMIN_URL);
  return validated?.replace(/\/+$/, '') ?? null;
}

export function readN8nAdminUrl(): string {
  const fromEnv = process.env.N8N_ADMIN_URL?.trim() || process.env.N8N_API_URL?.trim();
  return validateAdminToolUrl(fromEnv ?? DEFAULT_N8N_ADMIN_URL) ?? DEFAULT_N8N_ADMIN_URL;
}

function included(workflow: z.infer<typeof workflowSchema>): boolean {
  if (workflow.isArchived || !isN8nWorkflowIdAllowedInDrift(workflow.id)) return false;
  // Metadata can veto an allowed ID, never authorize another one.
  const folderName = workflow.parentFolder?.name ?? workflow.folderName ?? null;
  const tags = [...(workflow.tags ?? []), { name: workflow.name ?? '' }];
  const labels = [folderName, workflow.folderName, ...tags.map(tag => tag.name)];
  if (labels.some(label => /frid|privat/i.test(label ?? ''))) return false;
  return classifyN8nWorkflowForDrift({
    folderName, tags, hasParentFolder: !!workflow.parentFolder, foldersLoaded: !!folderName,
  }) !== 'excluded';
}

export async function loadSystemHealthN8n(fetchImpl: FetchFn = fetch): Promise<SystemHealthN8n> {
  const apiKey = process.env.N8N_API_KEY?.trim();
  const baseUrl = readN8nApiBaseUrl();
  if (!apiKey || !baseUrl) return { status: 'not_configured' };

  const headers = { Accept: 'application/json', 'X-N8N-API-KEY': apiKey };
  const now = Date.now();
  const cutoff = now - 24 * 60 * 60 * 1000;

  async function scan(
    resource: 'workflows' | 'executions',
    query: Record<string, string>,
    visit: (row: unknown) => void,
  ): Promise<'complete' | 'capped' | 'unavailable'> {
    const params = new URLSearchParams(query);
    const seen = new Set<string>();
    for (let page = 0; page < MAX_PAGES; page++) {
      const remaining = now + SYSTEM_HEALTH_FETCH_TIMEOUT_MS - Date.now();
      if (remaining <= 0) return 'unavailable';
      const result = await fetchJsonWithTimeout<unknown>(
        `${baseUrl}/api/v1/${resource}?${params}`,
        {
          method: 'GET', cache: 'no-store', redirect: 'error',
          headers,
        },
        fetchImpl,
        remaining,
      );
      if (!result.ok) return 'unavailable';
      const parsed = pageSchema.safeParse(result.data);
      if (!parsed.success) return 'unavailable';
      for (const row of parsed.data.data) visit(row);
      const next = parsed.data.nextCursor?.trim();
      if (!next) return 'complete';
      if (seen.has(next)) return 'capped';
      seen.add(next);
      params.set('cursor', next);
    }
    return 'capped';
  }

  let invalidScope = false;
  const allowed = new Set<string>();
  const denied = new Set<string>();
  const scope = await scan('workflows', { limit: '100', excludePinnedData: 'true' }, row => {
    const workflow = workflowSchema.safeParse(row);
    if (!workflow.success) {
      invalidScope = true;
      return;
    }
    const target = included(workflow.data) ? allowed : denied;
    target.add(workflow.data.id);
  });
  if (scope === 'unavailable') return { status: 'unavailable' };
  if (scope === 'capped' || invalidScope) return { status: 'incomplete_scope' };
  for (const key of denied) allowed.delete(key);
  if (!allowed.size) return { status: 'empty_scope' };

  // One scan for both metrics. Filter before projecting any execution metadata.
  const runs = new Map<string, z.infer<typeof executionSchema>>();
  let invalid = false;
  const coverage = await scan('executions', {
    limit: '250', includeData: 'false', startedAfter: new Date(cutoff).toISOString(),
  }, row => {
    const key = executionKey.safeParse(row);
    if (!key.success) {
      invalid = true;
      return;
    }
    if (!allowed.has(key.data.workflowId)) return;
    const parsed = executionSchema.safeParse(row);
    if (!parsed.success) {
      invalid = true;
      return;
    }
    const run = parsed.data;
    const started = Date.parse(run.startedAt);
    if (started < cutoff || started > now) return;
    runs.set(run.id, run);
  });
  if (coverage === 'unavailable') return { status: 'unavailable' };

  const sorted = Array.from(runs.values()).sort(
    (a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt),
  );
  return {
    status: 'ready',
    adminUrl: readN8nAdminUrl(),
    failedLast24Hours: sorted.filter(run => run.status === 'error').length,
    failedCountCapped: coverage === 'capped' || invalid,
    recentRuns: sorted.slice(0, 5),
  };
}
