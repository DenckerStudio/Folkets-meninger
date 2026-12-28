export type FormbricksSurveyStatus = 'draft' | 'inProgress' | 'paused' | 'completed' | (string & {});

export type FormbricksQuestionType =
  | 'openText'
  | 'multipleChoiceSingle'
  | 'multipleChoiceMulti'
  | 'rating'
  | 'nps'
  | 'cta'
  | 'consent'
  | 'pictureSelection'
  | 'fileUpload'
  | 'cal'
  | 'date'
  | 'matrix'
  | (string & {});

export type FormbricksLocalizedString = {
  default: string;
};

export type FormbricksChoice = {
  id: string;
  label: string;
};

export type FormbricksQuestionSummary = {
  id: string;
  type: FormbricksQuestionType;
  headline: string;
  required: boolean;
  choices: FormbricksChoice[];
};

export type FormbricksChoiceDistributionRow = {
  choiceId: string;
  label: string;
  count: number;
  percentage: number;
};

export type FormbricksQuestionAggregate =
  | {
      questionId: string;
      type: 'choice';
      headline: string;
      totalAnswers: number;
      skipped: number;
      distribution: FormbricksChoiceDistributionRow[];
    }
  | {
      questionId: string;
      type: 'openText';
      headline: string;
      totalAnswers: number;
      skipped: number;
      sampleAnswers: string[];
    }
  | {
      questionId: string;
      type: 'numeric';
      headline: string;
      totalAnswers: number;
      skipped: number;
      average: number | null;
      min: number | null;
      max: number | null;
      buckets: Array<{ label: string; count: number }>;
    }
  | {
      questionId: string;
      type: 'unsupported';
      headline: string;
      totalAnswers: number;
      skipped: number;
      note: string;
    };

export type FormbricksSurveyResultsSummary = {
  surveyId: string;
  surveyName: string;
  status: FormbricksSurveyStatus;
  statusLabel: string;
  periodDays: number | null;
  periodLabel: string;
  fetchedAt: string;
  totalResponses: number;
  completedResponses: number;
  partialResponses: number;
  questionAggregates: FormbricksQuestionAggregate[];
  freeTextAnswers: string[];
};

export type FormbricksApiCapability = {
  id: string;
  label: string;
  supported: boolean;
  reason?: string;
  docsPath?: string;
};

export type FormbricksAdminCapabilities = {
  appUrl: string;
  configured: boolean;
  capabilities: FormbricksApiCapability[];
};

export type FormbricksFreeTextTheme = {
  title: string;
  summary: string;
  exampleQuotes: string[];
  /** Antall svar som grunnla temaet (deterministisk telling eller AI). */
  answerCount?: number;
  /** Når AI kun så et utvalg: antall svar i utvalget (ikke hele undersøkelsen). */
  answerCountScope?: number;
  /** Totalt antall kvalifiserte svar i undersøkelsen. */
  answerCountEligible?: number;
};

export type FormbricksFreeTextThemeResult =
  | { ok: true; groupedBy: 'ai' | 'deterministic'; themes: FormbricksFreeTextTheme[] }
  | { ok: false; error: string };