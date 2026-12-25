import 'server-only';

import { mapWithConcurrency } from '@/lib/admin/analytics/async-pool';
import { fetchWithEditorialInsightTimeout } from '@/lib/admin/editorial-insight/server-fetch';
import type { EditorialInsightFeedbackRow } from '@/lib/admin/editorial-insight/types';
import type { FormbricksAdminSurveyRow } from '@/lib/admin/formbricks/formbricks-admin-client';
import { getFormbricksServerConfig } from '@/lib/admin/formbricks/server-config';

const MAX_SURVEYS_FOR_FEEDBACK = 8;
const RESPONSES_PER_SURVEY = 5;
const MAX_FEEDBACK_ROWS = 20;

type RawFormbricksResponse = {
  id?: unknown;
  createdAt?: unknown;
  surveyId?: unknown;
  data?: unknown;
  meta?: unknown;
};

function extractFeedbackStrings(data: unknown): string[] {
  if (!data || typeof data !== 'object') return [];
  const strings: string[] = [];
  for (const value of Object.values(data as Record<string, unknown>)) {
    if (typeof value !== 'string') continue;
    const trimmed = value.trim();
    if (trimmed.length < 4) continue;
    if (/^clicked$/i.test(trimmed)) continue;
    strings.push(trimmed);
  }
  return strings;
}

function pickExcerpt(strings: string[]): string {
  const sorted = [...strings].sort((a, b) => b.length - a.length);
  const best = sorted[0] ?? '';
  if (best.length <= 240) return best;
  return `${best.slice(0, 237).trimEnd()}…`;
}

function readMetaAction(meta: unknown): string | null {
  if (!meta || typeof meta !== 'object') return null;
  const action = (meta as { action?: unknown }).action;
  return typeof action === 'string' && action.trim() ? action.trim() : null;
}

function readMetaUrl(meta: unknown): string | null {
  if (!meta || typeof meta !== 'object') return null;
  const url = (meta as { url?: unknown }).url;
  return typeof url === 'string' && url.trim() ? url.trim() : null;
}

async function fetchSurveyResponses(
  surveyId: string,
  apiKey: string,
  appUrl: string,
): Promise<RawFormbricksResponse[]> {
  const url = `${appUrl.replace(/\/+$/, '')}/api/v1/management/responses?surveyId=${encodeURIComponent(surveyId)}&limit=${RESPONSES_PER_SURVEY}`;
  try {
    const res = await fetchWithEditorialInsightTimeout(url, {
      method: 'GET',
      headers: {
        'x-api-key': apiKey,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const json: unknown = await res.json();
    if (!json || typeof json !== 'object') return [];
    const data = (json as { data?: unknown }).data;
    return Array.isArray(data) ? (data as RawFormbricksResponse[]) : [];
  } catch {
    return [];
  }
}

export type FormbricksInsightFeedbackResult =
  | { ok: true; configured: false; rows: [] }
  | { ok: true; configured: true; rows: EditorialInsightFeedbackRow[] }
  | { ok: false; configured: true; error: string };

export async function loadFormbricksInsightFeedback(
  surveys: FormbricksAdminSurveyRow[],
): Promise<FormbricksInsightFeedbackResult> {
  const config = getFormbricksServerConfig();
  if (!config.configured || !config.apiKey) {
    return { ok: true, configured: false, rows: [] };
  }

  const activeSurveys = surveys.slice(0, MAX_SURVEYS_FOR_FEEDBACK);
  if (activeSurveys.length === 0) {
    return { ok: true, configured: true, rows: [] };
  }

  try {
    const perSurvey = await mapWithConcurrency(activeSurveys, 3, async (survey) => {
      const raw = await fetchSurveyResponses(survey.id, config.apiKey!, config.appUrl);
      return raw.map((row) => {
        const id = typeof row.id === 'string' ? row.id : '';
        const createdAt = typeof row.createdAt === 'string' ? row.createdAt : '';
        const excerpt = pickExcerpt(extractFeedbackStrings(row.data));
        if (!id || !createdAt || !excerpt) return null;
        return {
          id,
          surveyId: survey.id,
          surveyName: survey.name,
          createdAt,
          excerpt,
          actionLabel: readMetaAction(row.meta),
          pageUrl: readMetaUrl(row.meta),
        } satisfies EditorialInsightFeedbackRow;
      });
    });

    const rows = perSurvey
      .flat()
      .filter((row): row is EditorialInsightFeedbackRow => row !== null)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, MAX_FEEDBACK_ROWS);

    return { ok: true, configured: true, rows };
  } catch {
    return { ok: false, configured: true, error: 'Utilgjengelig' };
  }
}