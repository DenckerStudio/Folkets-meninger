import 'server-only';

import { aggregateFormbricksResponses } from '@/lib/admin/formbricks/aggregate-responses';
import {
  formbricksManagementRequest,
  readListData,
  resolveFormbricksManagementConfig,
  type FormbricksFetchFn,
} from '@/lib/admin/formbricks/management-http';
import {
  filterResponsesByPeriod,
  parseFormbricksResponses,
} from '@/lib/admin/formbricks/parse-responses';
import {
  parseFormbricksQuestions,
  parseFormbricksSurveyName,
  parseFormbricksSurveyStatus,
} from '@/lib/admin/formbricks/parse-survey';
import { formbricksSurveyStatusLabel } from '@/lib/admin/formbricks/survey-status';
import type { FormbricksSurveyResultsSummary } from '@/lib/admin/formbricks/types';
import { getFormbricksMockSurveyResults } from '@/lib/admin/formbricks/mock/fixtures';

const PAGE_SIZE = 250;
const MAX_PAGES = 20;

function periodLabel(periodDays: number | null): string {
  if (periodDays === null) return 'Hele perioden';
  if (periodDays === 7) return 'Siste 7 dager';
  if (periodDays === 30) return 'Siste 30 dager';
  if (periodDays === 90) return 'Siste 90 dager';
  return `Siste ${periodDays} dager`;
}

async function fetchAllSurveyResponses(args: {
  surveyId: string;
  apiKey: string;
  appUrl: string;
  fetchImpl?: FormbricksFetchFn;
}): Promise<
  | { ok: true; responses: ReturnType<typeof parseFormbricksResponses> }
  | { ok: false; error: string }
> {
  const allRaw: unknown[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const skip = page * PAGE_SIZE;
    const path = `/api/v1/management/responses?surveyId=${encodeURIComponent(args.surveyId)}&limit=${PAGE_SIZE}&skip=${skip}`;
    const result = await formbricksManagementRequest(path, {
      apiKey: args.apiKey,
      appUrl: args.appUrl,
      fetchImpl: args.fetchImpl,
    });
    if (!result.ok) {
      return { ok: false, error: result.error.message };
    }
    const batch = readListData(result.data);
    allRaw.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  return { ok: true, responses: parseFormbricksResponses(allRaw) };
}

export type LoadFormbricksSurveyResultsResult =
  | { ok: true; results: FormbricksSurveyResultsSummary }
  | { ok: false; configured: boolean; error: string };

export async function loadFormbricksSurveyResults(args: {
  surveyId: string;
  periodDays: number | null;
  fetchImpl?: FormbricksFetchFn;
  useMock?: boolean;
}): Promise<LoadFormbricksSurveyResultsResult> {
  if (args.useMock) {
    const mock = getFormbricksMockSurveyResults(args.surveyId, args.periodDays);
    if (mock) return { ok: true, results: mock };
  }

  const config = resolveFormbricksManagementConfig();
  if (!config) {
    return { ok: false, configured: false, error: 'Formbricks er ikke konfigurert' };
  }

  const surveyPath = `/api/v1/management/surveys/${encodeURIComponent(args.surveyId)}`;
  const surveyRes = await formbricksManagementRequest(surveyPath, {
    apiKey: config.apiKey,
    appUrl: config.appUrl,
    fetchImpl: args.fetchImpl,
  });
  if (!surveyRes.ok) {
    return {
      ok: false,
      configured: true,
      error: surveyRes.error.message,
    };
  }

  const surveyPayload =
    surveyRes.data && typeof surveyRes.data === 'object' && 'data' in surveyRes.data
      ? (surveyRes.data as { data?: unknown }).data
      : surveyRes.data;

  const questions = parseFormbricksQuestions(
    surveyPayload && typeof surveyPayload === 'object'
      ? (surveyPayload as { questions?: unknown }).questions
      : [],
  );

  const responsesResult = await fetchAllSurveyResponses({
    surveyId: args.surveyId,
    apiKey: config.apiKey,
    appUrl: config.appUrl,
    fetchImpl: args.fetchImpl,
  });
  if (!responsesResult.ok) {
    return { ok: false, configured: true, error: responsesResult.error };
  }

  const filtered = filterResponsesByPeriod(responsesResult.responses, args.periodDays);
  const completedResponses = filtered.filter((row) => row.finished).length;
  const partialResponses = filtered.length - completedResponses;
  const { aggregates, freeTextAnswers } = aggregateFormbricksResponses({
    questions,
    responses: filtered,
  });

  const status = parseFormbricksSurveyStatus(surveyPayload) as FormbricksSurveyResultsSummary['status'];

  return {
    ok: true,
    results: {
      surveyId: args.surveyId,
      surveyName: parseFormbricksSurveyName(surveyPayload),
      status,
      statusLabel: formbricksSurveyStatusLabel(status),
      periodDays: args.periodDays,
      periodLabel: periodLabel(args.periodDays),
      fetchedAt: new Date().toISOString(),
      totalResponses: filtered.length,
      completedResponses,
      partialResponses,
      questionAggregates: aggregates,
      freeTextAnswers: freeTextAnswers.slice(0, 200),
    },
  };
}