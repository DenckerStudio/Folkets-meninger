import type { FormbricksAdminCapabilities } from '@/lib/admin/formbricks/types';
import type { FormbricksSurveyResultsSummary } from '@/lib/admin/formbricks/types';
import type { FormbricksFreeTextTheme } from '@/lib/admin/formbricks/types';

export type FormbricksSurveyRow = {
  id: string;
  name: string;
  status: string;
  statusLabel: string;
  responseCount: number | null;
};

export type FormbricksSurveysPayload =
  | {
      configured: boolean;
      appUrl: string;
      surveys: FormbricksSurveyRow[];
      fetchedAt?: string;
      capabilities?: FormbricksAdminCapabilities;
      error?: string;
    }
  | { error: string };

export type FormbricksPeriodDays = 7 | 30 | 90 | null;

export type FormbricksThemePayload = {
  groupedBy: 'ai' | 'deterministic';
  themes: FormbricksFreeTextTheme[];
};

export type { FormbricksSurveyResultsSummary, FormbricksFreeTextTheme };