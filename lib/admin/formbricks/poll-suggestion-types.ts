import type { FormbricksFreeTextTheme } from '@/lib/admin/formbricks/types';

export type FormbricksPollSuggestionInput = {
  surveyId: string;
  surveyName: string;
  theme: FormbricksFreeTextTheme;
  suggestedQuestion: string;
  adminUserId: string;
  responseSampleCount: number;
};

export type FormbricksPollSuggestionRow = {
  id: string;
  survey_id: string;
  survey_name: string;
  suggested_title: string;
  suggested_question: string;
  theme_summary: string;
  response_sample_count: number;
  status: string;
  created_at: string;
};

export type FormbricksPollSuggestionResult =
  | { ok: true; id: string }
  | { ok: false; status: number; error: string };