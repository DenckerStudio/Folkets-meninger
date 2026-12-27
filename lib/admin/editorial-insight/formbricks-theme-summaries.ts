import 'server-only';

import { summarizeFormbricksFreeTextThemes } from '@/lib/admin/formbricks/free-text-themes';
import { loadFormbricksAdminSurveys } from '@/lib/admin/formbricks/formbricks-admin-client';
import { loadFormbricksInsightFeedback } from '@/lib/admin/formbricks/formbricks-insight-responses';
import type { EditorialInsightFormbricksThemeRow } from '@/lib/admin/editorial-insight/types';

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

  const rows: EditorialInsightFormbricksThemeRow[] = summarized.themes.map((theme, index) => ({
    id: `fb-theme-${index + 1}`,
    title: theme.title,
    summary: theme.summary,
    groupedBy: summarized.groupedBy,
    answerCount: theme.exampleQuotes.length > 0 ? theme.exampleQuotes.length + 1 : 2,
  }));

  return { rows: rows.slice(0, 6), configured: true };
}