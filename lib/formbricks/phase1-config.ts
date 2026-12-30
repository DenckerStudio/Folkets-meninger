import manifest from '@/lib/formbricks/phase1-deployed.manifest.json';

export type FormbricksPhase1InlineSurveyKey = 'blogInline' | 'searchInline';

type ManifestSurvey = {
  surveyId: string;
  questions: Record<string, string>;
};

function surveyFromManifest(key: FormbricksPhase1InlineSurveyKey): ManifestSurvey | null {
  const row = manifest[key];
  if (!row?.surveyId?.trim()) return null;
  const questions: Record<string, string> = {};
  for (const [name, id] of Object.entries(row.questions ?? {})) {
    if (typeof id === 'string' && id.trim()) questions[name] = id.trim();
  }
  if (Object.keys(questions).length === 0) return null;
  return { surveyId: row.surveyId.trim(), questions };
}

export function getPhase1InlineSurvey(key: FormbricksPhase1InlineSurveyKey): ManifestSurvey | null {
  if (process.env.NEXT_PUBLIC_FM_FORMBRICKS_PHASE1_E2E === '1') {
    return {
      surveyId: `e2e-${key}`,
      questions:
        key === 'blogInline'
          ? { useful: 'q-useful', balanced: 'q-balanced', missing: 'q-missing' }
          : { found: 'q-found', problem: 'q-problem' },
    };
  }
  return surveyFromManifest(key);
}

export function isPhase1InlineSurveyConfigured(key: FormbricksPhase1InlineSurveyKey): boolean {
  return getPhase1InlineSurvey(key) !== null;
}
