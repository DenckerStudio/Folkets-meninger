import 'server-only';

import { getFormbricksServerConfig } from '@/lib/admin/formbricks/server-config';

const TWELVE_MONTHS_MS = 365 * 24 * 60 * 60 * 1000;
const PAGE_SIZE = 100;

type ManagementList<T> = { data?: T[] } | T[];

function readRows<T>(json: unknown): T[] {
  if (Array.isArray(json)) return json;
  if (json && typeof json === 'object' && Array.isArray((json as { data?: T[] }).data)) {
    return (json as { data: T[] }).data;
  }
  return [];
}

async function managementFetch(
  appUrl: string,
  apiKey: string,
  pathname: string,
  options: { method?: string } = {},
): Promise<unknown> {
  const res = await fetch(`${appUrl.replace(/\/+$/, '')}${pathname}`, {
    method: options.method ?? 'GET',
    headers: { 'x-api-key': apiKey, Accept: 'application/json' },
    cache: 'no-store',
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Formbricks ${pathname}: HTTP ${res.status}`);
  }
  return text ? (JSON.parse(text) as unknown) : null;
}

export type PurgeFormbricksOldResponsesResult = {
  deleted: number;
  scanned: number;
  dryRun: boolean;
};

/**
 * Sletter svar eldre enn 12 måneder for FM fase 1-undersøkelser.
 * Paginerer alltid fra skip=0 etter sletting fordi listen endrer seg.
 */
export async function purgeFormbricksResponsesOlderThanTwelveMonths(options?: {
  dryRun?: boolean;
}): Promise<PurgeFormbricksOldResponsesResult> {
  const config = getFormbricksServerConfig();
  if (!config?.apiKey || !config.appUrl) {
    throw new Error('FORMBRICKS_API_KEY eller app-url mangler');
  }

  const dryRun = options?.dryRun === true;
  const cutoff = Date.now() - TWELVE_MONTHS_MS;
  const workspaceId = config.workspaceId;
  const surveysJson = await managementFetch(config.appUrl, config.apiKey, '/api/v1/management/surveys?limit=250');
  const surveys = readRows<{ id?: string; name?: string; workspaceId?: string }>(surveysJson);

  let deleted = 0;
  let scanned = 0;

  for (const survey of surveys) {
    if (!survey?.id || !survey.name?.startsWith('FM fase 1')) continue;
    if (workspaceId && survey.workspaceId && survey.workspaceId !== workspaceId) continue;

    for (;;) {
      const pageJson = await managementFetch(
        config.appUrl,
        config.apiKey,
        `/api/v1/management/responses?surveyId=${encodeURIComponent(survey.id)}&limit=${PAGE_SIZE}&skip=0`,
      );
      const page = readRows<{ id?: string; createdAt?: string | number }>(pageJson);
      if (!page.length) break;

      let deletedThisPass = 0;
      for (const row of page) {
        scanned += 1;
        if (!row?.id) continue;
        const created =
          typeof row.createdAt === 'string' ? Date.parse(row.createdAt) : Number(row.createdAt);
        if (!Number.isFinite(created) || created >= cutoff) continue;
        if (!dryRun) {
          await managementFetch(
            config.appUrl,
            config.apiKey,
            `/api/v1/management/responses/${encodeURIComponent(row.id)}`,
            { method: 'DELETE' },
          );
        }
        deleted += 1;
        deletedThisPass += 1;
      }

      if (deletedThisPass === 0) break;
    }
  }

  return { deleted, scanned, dryRun };
}