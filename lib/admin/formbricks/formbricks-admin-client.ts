import 'server-only';

import { mapWithConcurrency } from '@/lib/admin/analytics/async-pool';
import {
  formbricksManagementRequest,
  readListData,
  resolveFormbricksManagementConfig,
  type FormbricksFetchFn,
} from '@/lib/admin/formbricks/management-http';
import { countFormbricksManagementResponses } from '@/lib/admin/formbricks/response-count';
import { getFormbricksMockSurveysResult } from '@/lib/admin/formbricks/mock/fixtures';
import { formbricksSurveyStatusLabel } from '@/lib/admin/formbricks/survey-status';
import { getFormbricksServerConfig } from '@/lib/admin/formbricks/server-config';

export type FormbricksAdminSurveyRow = {
  id: string;
  name: string;
  status: string;
  statusLabel: string;
  responseCount: number | null;
};

export type FormbricksAdminSurveysResult =
  | {
      ok: true;
      configured: true;
      appUrl: string;
      surveys: FormbricksAdminSurveyRow[];
      fetchedAt: string;
    }
  | {
      ok: true;
      configured: false;
      appUrl: string;
      surveys: [];
      fetchedAt: string;
    }
  | {
      ok: false;
      configured: true;
      appUrl: string;
      error: string;
      fetchedAt: string;
    };

type RawSurvey = {
  id?: unknown;
  name?: unknown;
  status?: unknown;
  environmentId?: unknown;
  workspaceId?: unknown;
};

function matchesEnvironmentFilter(
  survey: RawSurvey,
  environmentId: string | null,
): boolean {
  if (!environmentId) return true;
  const env = typeof survey.environmentId === 'string' ? survey.environmentId : null;
  const workspace =
    typeof survey.workspaceId === 'string' ? survey.workspaceId : null;
  return env === environmentId || workspace === environmentId;
}

function readSurveyEmbeddedResponseCount(raw: RawSurvey): number | null {
  const candidates = [
    (raw as Record<string, unknown>).responseCount,
    (raw as Record<string, unknown>).numResponses,
    (raw as Record<string, unknown>).responsesCount,
  ];
  for (const value of candidates) {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return null;
}

async function loadResponseCount(
  surveyId: string,
  apiKey: string,
  appUrl: string,
  fetchImpl?: FormbricksFetchFn,
  embeddedCount?: number | null,
): Promise<number | null> {
  if (embeddedCount !== null && embeddedCount !== undefined) return embeddedCount;
  return countFormbricksManagementResponses({
    surveyId,
    apiKey,
    appUrl,
    fetchImpl,
  });
}

export async function loadFormbricksAdminSurveys(options?: {
  fetchImpl?: FormbricksFetchFn;
  useMock?: boolean;
}): Promise<FormbricksAdminSurveysResult> {
  const fetchedAt = new Date().toISOString();
  const config = getFormbricksServerConfig();

  if (options?.useMock) {
    const mock = getFormbricksMockSurveysResult();
    return { ...mock, fetchedAt };
  }

  if (!config.configured || !config.apiKey) {
    return {
      ok: true,
      configured: false,
      appUrl: config.appUrl,
      surveys: [],
      fetchedAt,
    };
  }

  const listResult = await formbricksManagementRequest(
    '/api/v1/management/surveys?limit=250',
    {
      apiKey: config.apiKey,
      appUrl: config.appUrl,
      fetchImpl: options?.fetchImpl,
    },
  );

  if (!listResult.ok) {
    return {
      ok: false,
      configured: true,
      appUrl: config.appUrl,
      error: listResult.error.message,
      fetchedAt,
    };
  }

  const rawSurveys = readListData(listResult.data)
    .filter((row): row is RawSurvey => Boolean(row && typeof row === 'object'))
    .filter((row) => matchesEnvironmentFilter(row, config.environmentId));

  const rows = await mapWithConcurrency(rawSurveys, 4, async (row) => {
    const id = typeof row.id === 'string' ? row.id : '';
    const name = typeof row.name === 'string' ? row.name : 'Uten navn';
    const status = typeof row.status === 'string' ? row.status : 'unknown';
    if (!id) {
      return null;
    }
    const responseCount = await loadResponseCount(
      id,
      config.apiKey!,
      config.appUrl,
      options?.fetchImpl,
      readSurveyEmbeddedResponseCount(row),
    );
    return {
      id,
      name,
      status,
      statusLabel: formbricksSurveyStatusLabel(status),
      responseCount,
    } satisfies FormbricksAdminSurveyRow;
  });

  return {
    ok: true,
    configured: true,
    appUrl: config.appUrl,
    surveys: rows.filter((row): row is FormbricksAdminSurveyRow => row !== null),
    fetchedAt,
  };
}

export function isFormbricksManagementReady(): boolean {
  return Boolean(resolveFormbricksManagementConfig());
}