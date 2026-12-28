import 'server-only';

import { stableFormbricksThemeId } from '@/lib/admin/editorial-insight/stable-theme-id';
import { summarizeFormbricksFreeTextThemes } from '@/lib/admin/formbricks/free-text-themes';
import { loadFormbricksAdminSurveys } from '@/lib/admin/formbricks/formbricks-admin-client';
import { loadFormbricksInsightFeedback } from '@/lib/admin/formbricks/formbricks-insight-responses';
import type { EditorialInsightFormbricksThemeRow } from '@/lib/admin/editorial-insight/types';

const AGGREGATE_SURVEY_ID = 'formbricks-insight-aggregate';

export async function loadEditorialInsightFormbricksThemes(): Promise<{
  rows: EditorialInsightFormbricksThemeRow[];
  configured: boolean;
}> {
  const surveysResult = await loadFormbricksAdminSurveys();
  if (!surveysResult.configured) {
    return { rows: [], configured: false };
  }
  if (!surveysResult.ok || surveysResult.surveys.length === 0) {
    return { rows: [], configured: true };
  }

  const feedbackResult = await loadFormbricksInsightFeedback(surveysResult.surveys);
  if (!feedbackResult.ok || feedbackResult.rows.length === 0) {
    return { rows: [], configured: true };
  }

  const excerpts = feedbackResult.rows.map((row) => row.excerpt);
  const summarized = await summarizeFormbricksFreeTextThemes({
    surveyName: 'Besøksundersøkelser (aggregert)',
    answers: excerpts,
  });

  if (!summarized.ok) {
    return { rows: [], configured: true };
  }

  const rows: EditorialInsightFormbricksThemeRow[] = summarized.themes.map((theme) => ({
    id: stableFormbricksThemeId(AGGREGATE_SURVEY_ID, theme.title),
    title: theme.title,
    summary: theme.summary,
    groupedBy: summarized.groupedBy,
    answerCount: theme.answerCount,
  }));

  return { rows: rows.slice(0, 6), configured: true };
}