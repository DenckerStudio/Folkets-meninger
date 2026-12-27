import { aggregateFormbricksResponses } from '@/lib/admin/formbricks/aggregate-responses';
import { filterResponsesByPeriod, parseFormbricksResponses } from '@/lib/admin/formbricks/parse-responses';
import { parseFormbricksQuestions } from '@/lib/admin/formbricks/parse-survey';
import { formbricksSurveyStatusLabel } from '@/lib/admin/formbricks/survey-status';
import type {
  FormbricksAdminSurveyRow,
  FormbricksAdminSurveysResult,
} from '@/lib/admin/formbricks/formbricks-admin-client';
import type { FormbricksSurveyResultsSummary } from '@/lib/admin/formbricks/types';

export const FORMBRICKS_E2E_SURVEY_ID = 'e2e-survey-open';
export const FORMBRICKS_E2E_SURVEY_DRAFT_ID = 'e2e-survey-draft';

const MOCK_SURVEY_ROWS: FormbricksAdminSurveyRow[] = [
  {
    id: FORMBRICKS_E2E_SURVEY_ID,
    name: 'Hva savner du på forsiden?',
    status: 'inProgress',
    statusLabel: formbricksSurveyStatusLabel('inProgress'),
    responseCount: 4,
  },
  {
    id: FORMBRICKS_E2E_SURVEY_DRAFT_ID,
    name: 'Utkast: skole og utdanning',
    status: 'draft',
    statusLabel: formbricksSurveyStatusLabel('draft'),
    responseCount: 0,
  },
];

const MOCK_QUESTIONS = parseFormbricksQuestions([
  {
    id: 'q-open',
    type: 'openText',
    headline: { default: 'Hva lurer du på?' },
    required: false,
  },
  {
    id: 'q-choice',
    type: 'multipleChoiceSingle',
    headline: { default: 'Hvilken type innhold savner du mest?' },
    required: true,
    choices: [
      { id: 'c-blogg', label: { default: 'Forklarende blogg' } },
      { id: 'c-poll', label: { default: 'Flere avstemninger' } },
      { id: 'c-sak', label: { default: 'Dypere saksbrief' } },
    ],
  },
]);

const MOCK_RAW_RESPONSES = parseFormbricksResponses([
  {
    id: 'r1',
    surveyId: FORMBRICKS_E2E_SURVEY_ID,
    createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    finished: true,
    data: {
      'q-open': 'Jeg skjønner ikke hvordan partiene stemmer om klima',
      'q-choice': 'c-blogg',
    },
  },
  {
    id: 'r2',
    surveyId: FORMBRICKS_E2E_SURVEY_ID,
    createdAt: new Date(Date.now() - 5 * 86_400_000).toISOString(),
    finished: true,
    data: {
      'q-open': 'Mer oversikt over hva Stortinget behandler nå',
      'q-choice': 'c-sak',
    },
  },
  {
    id: 'r3',
    surveyId: FORMBRICKS_E2E_SURVEY_ID,
    createdAt: new Date(Date.now() - 12 * 86_400_000).toISOString(),
    finished: true,
    data: {
      'q-open': 'Klima og partistemmer er vanskelig å forstå',
      'q-choice': 'c-poll',
    },
  },
  {
    id: 'r4',
    surveyId: FORMBRICKS_E2E_SURVEY_ID,
    createdAt: new Date(Date.now() - 40 * 86_400_000).toISOString(),
    finished: false,
    data: { 'q-choice': 'c-blogg' },
  },
]);

export function getFormbricksMockSurveysResult(): FormbricksAdminSurveysResult {
  return {
    ok: true,
    configured: true,
    appUrl: 'https://svar.heyklever.app',
    surveys: MOCK_SURVEY_ROWS,
    fetchedAt: new Date().toISOString(),
  };
}

export function getFormbricksMockSurveyResults(
  surveyId: string,
  periodDays: number | null,
): FormbricksSurveyResultsSummary | null {
  const row = MOCK_SURVEY_ROWS.find((s) => s.id === surveyId);
  if (!row) return null;

  const filtered = filterResponsesByPeriod(MOCK_RAW_RESPONSES, periodDays);
  const completedResponses = filtered.filter((r) => r.finished).length;
  const { aggregates, freeTextAnswers } = aggregateFormbricksResponses({
    questions: MOCK_QUESTIONS,
    responses: filtered,
  });

  return {
    surveyId: row.id,
    surveyName: row.name,
    status: row.status,
    statusLabel: row.statusLabel,
    periodDays,
    periodLabel:
      periodDays === null ? 'Hele perioden' : periodDays === 7 ? 'Siste 7 dager' : 'Siste 30 dager',
    fetchedAt: new Date().toISOString(),
    totalResponses: filtered.length,
    completedResponses,
    partialResponses: filtered.length - completedResponses,
    questionAggregates: aggregates,
    freeTextAnswers,
  };
}