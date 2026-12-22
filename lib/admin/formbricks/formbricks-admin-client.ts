import 'server-only';

import { mapWithConcurrency } from '@/lib/admin/analytics/async-pool';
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
    }
  | {
      ok: true;
      configured: false;
      appUrl: string;
      surveys: [];
    }
  | {
      ok: false;
      configured: true;
      appUrl: string;
      error: string;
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

async function formbricksManagementFetch(
  path: string,
  apiKey: string,
  appUrl: string,
): Promise<Response> {
  const url = `${appUrl.replace(/\/+$/, '')}${path}`;
  return fetch(url, {
    method: 'GET',
    headers: {
      'x-api-key': apiKey,
      Accept: 'application/json',
    },
    cache: 'no-store',
  });
}

function parseSurveyList(payload: unknown): RawSurvey[] {
  if (!payload || typeof payload !== 'object') return [];
  const data = (payload as { data?: unknown }).data;
  return Array.isArray(data) ? (data as RawSurvey[]) : [];
}

function parseResponseTotal(payload: unknown): number | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as Record<string, unknown>;
  if (typeof record.total === 'number' && Number.isFinite(record.total)) {
    return record.total;
  }
  const meta = record.meta;
  if (meta && typeof meta === 'object') {
    const total = (meta as Record<string, unknown>).total;
    if (typeof total === 'number' && Number.isFinite(total)) return total;
  }
  const data = record.data;
  if (Array.isArray(data)) return data.length;
  return null;
}

async function loadResponseCount(
  surveyId: string,
  apiKey: string,
  appUrl: string,
): Promise<number | null> {
  const res = await formbricksManagementFetch(
    `/api/v1/management/responses?surveyId=${encodeURIComponent(surveyId)}&limit=1`,
    apiKey,
    appUrl,
  );
  if (!res.ok) return null;
  try {
    const json: unknown = await res.json();
    return parseResponseTotal(json);
  } catch {
    return null;
  }
}

export async function loadFormbricksAdminSurveys(): Promise<FormbricksAdminSurveysResult> {
  const config = getFormbricksServerConfig();
  if (!config.configured || !config.apiKey) {
    return {
      ok: true,
      configured: false,
      appUrl: config.appUrl,
      surveys: [],
    };
  }

  const listRes = await formbricksManagementFetch(
    '/api/v1/management/surveys?limit=250',
    config.apiKey,
    config.appUrl,
  );

  if (!listRes.ok) {
    let message = `Formbricks svarte med HTTP ${listRes.status}`;
    try {
      const errJson: unknown = await listRes.json();
      if (errJson && typeof errJson === 'object' && 'message' in errJson) {
        const m = (errJson as { message?: unknown }).message;
        if (typeof m === 'string' && m.trim()) message = m.trim();
      }
    } catch {
      // ignore
    }
    return {
      ok: false,
      configured: true,
      appUrl: config.appUrl,
      error: message,
    };
  }

  let listJson: unknown;
  try {
    listJson = await listRes.json();
  } catch {
    return {
      ok: false,
      configured: true,
      appUrl: config.appUrl,
      error: 'Ugyldig svar fra Formbricks',
    };
  }

  const rawSurveys = parseSurveyList(listJson).filter((row) =>
    matchesEnvironmentFilter(row, config.environmentId),
  );

  const rows = await mapWithConcurrency(rawSurveys, 4, async (row) => {
    const id = typeof row.id === 'string' ? row.id : '';
    const name = typeof row.name === 'string' ? row.name : 'Uten navn';
    const status = typeof row.status === 'string' ? row.status : 'unknown';
    if (!id) {
      return null;
    }
    const responseCount = await loadResponseCount(id, config.apiKey!, config.appUrl);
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
  };
}