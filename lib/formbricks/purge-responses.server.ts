import 'server-only';

import { getFormbricksServerConfig } from '@/lib/admin/formbricks/server-config';
import {
  PAGE_SIZE,
  purgeOldResponsesPaginated,
} from '../../scripts/formbricks/lib/purge-old-responses-core.mjs';

const TWELVE_MONTHS_MS = 365 * 24 * 60 * 60 * 1000;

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
 * Paginerer med økende offset (nyeste først i API).
 */
export async function purgeFormbricksResponsesOlderThanTwelveMonths(options?: {
  dryRun?: boolean;
}): Promise<PurgeFormbricksOldResponsesResult> {
  const config = getFormbricksServerConfig();
  const appUrl = config?.appUrl;
  const apiKey = config?.apiKey;
  if (!apiKey || !appUrl) {
    throw new Error('FORMBRICKS_API_KEY eller app-url mangler');
  }

  const dryRun = options?.dryRun === true;
  const cutoff = Date.now() - TWELVE_MONTHS_MS;
  const workspaceId = config.workspaceId;
  const surveysJson = await managementFetch(appUrl, apiKey, '/api/v1/management/surveys?limit=250');
  const surveys = readRows<{ id?: string; name?: string; workspaceId?: string }>(surveysJson);

  let deleted = 0;
  let scanned = 0;

  for (const survey of surveys) {
    if (!survey?.id || !survey.name?.startsWith('FM fase 1')) continue;
    if (workspaceId && survey.workspaceId && survey.workspaceId !== workspaceId) continue;

    const surveyId = survey.id;
    const result = await purgeOldResponsesPaginated({
      cutoffMs: cutoff,
      dryRun,
      fetchPage: async (offset) => {
        const pageJson = await managementFetch(
          appUrl,
          apiKey,
          `/api/v1/management/responses?surveyId=${encodeURIComponent(surveyId)}&limit=${PAGE_SIZE}&skip=${offset}`,
        );
        return readRows<{ id?: string; createdAt?: string | number }>(pageJson);
      },
      deleteResponse: dryRun
        ? undefined
        : async (responseId) => {
            await managementFetch(
              appUrl,
              apiKey,
              `/api/v1/management/responses/${encodeURIComponent(responseId)}`,
              { method: 'DELETE' },
            );
          },
    });
    deleted += result.deleted;
    scanned += result.scanned;
  }

  return { deleted, scanned, dryRun };
}