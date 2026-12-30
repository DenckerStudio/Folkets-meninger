import { randomBytes } from 'node:crypto';
import { validateSurveyBodyForPhase1 } from './formbricks-62-validation.mjs';

export function localId() {
  return randomBytes(12).toString('hex').slice(0, 24);
}

export function surveyPresentationFields(languageSettings) {
  const base = {
    recontactDays: 14,
    displayOption: 'displayOnce',
    displayLimit: 1,
    delay: 0,
    singleUse: { enabled: false, isEncrypted: true },
  };
  if (languageSettings) {
    return { ...base, languages: languageSettings };
  }
  return base;
}

export function buildQuestion(q, { existingId, isLast }) {
  const id = existingId ?? localId();
  const buttonLabel = { default: isLast ? 'Send' : 'Neste' };
  const backButtonLabel = { default: 'Tilbake' };
  if (q.type === 'openText') {
    return {
      id,
      type: 'openText',
      headline: { default: q.headline },
      required: q.required === true,
      placeholder: { default: q.placeholder || '' },
      subheader: { default: '' },
      inputType: 'text',
      buttonLabel,
      backButtonLabel,
    };
  }
  const choiceIds = (q.choices || []).map(() => localId());
  return {
    id,
    type: q.type,
    headline: { default: q.headline },
    required: q.required !== false,
    choices: (q.choices || []).map((label, index) => ({
      id: choiceIds[index],
      label: { default: label },
    })),
    buttonLabel,
    backButtonLabel,
  };
}

export function triggerFromActionClass(actionClass) {
  return {
    actionClass: structuredClone(actionClass),
    enabled: true,
  };
}

export function buildSurveyBody(def, { actionClassForTrigger, existingSurvey, languageSettings }) {
  const existingQuestions = Array.isArray(existingSurvey?.questions) ? existingSurvey.questions : [];
  const questions = def.questions.map((q, index) => {
    const built = buildQuestion(q, {
      existingId: existingQuestions[index]?.id,
      isLast: index === def.questions.length - 1,
    });
    return { key: q.id, built };
  });

  const endingId = existingSurvey?.endings?.[0]?.id ?? localId();
  const body = {
    name: def.name,
    status: existingSurvey?.status ?? def.status ?? 'draft',
    type: def.type === 'link' ? 'link' : 'app',
    workspaceId: def.workspaceId,
    ...surveyPresentationFields(languageSettings),
    questions: questions.map((row) => row.built),
    endings: [
      {
        id: endingId,
        type: 'endScreen',
        headline: { default: 'Takk for tilbakemeldingen!' },
        subheader: { default: 'Svaret hjelper oss å forbedre Folkets Meninger.' },
      },
    ],
    welcomeCard: { enabled: false },
    hiddenFields: { enabled: false, fieldIds: [] },
    triggers: [],
  };

  if (def.trigger?.action && actionClassForTrigger) {
    body.triggers = [triggerFromActionClass(actionClassForTrigger)];
  }

  validateSurveyBodyForPhase1(body);

  const questionMap = {};
  for (const row of questions) {
    questionMap[row.key] = row.built.id;
  }
  return { body, questionMap };
}

export function mapQuestionsFromExisting(survey, def) {
  const map = {};
  const rows = Array.isArray(survey?.questions) ? survey.questions : [];
  def.questions.forEach((q, index) => {
    const id = rows[index]?.id;
    if (typeof id === 'string') map[q.id] = id;
  });
  return map;
}

export function surveyInWorkspace(row, workspaceId) {
  if (!row) return false;
  if (!workspaceId) return true;
  return !row.workspaceId || row.workspaceId === workspaceId;
}