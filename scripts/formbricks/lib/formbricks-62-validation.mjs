/**
 * Minimal validering mot Formbricks 6.2.0 management-forventninger (fase 1).
 * Brukes i node:test før ekte API-kall.
 */

export function assertValidActionClassForTrigger(actionClass) {
  if (!actionClass || typeof actionClass !== 'object') {
    throw new Error('actionClass må være et objekt');
  }
  const required = ['id', 'name', 'key', 'type', 'workspaceId', 'createdAt', 'updatedAt'];
  for (const field of required) {
    if (typeof actionClass[field] !== 'string' || !actionClass[field].trim()) {
      throw new Error(`actionClass mangler felt ${field}`);
    }
  }
  if (actionClass.type === 'code' && 'noCodeConfig' in actionClass === false) {
    throw new Error('code actionClass mangler felt noCodeConfig (kan være null fra API)');
  }
}

export function validateSurveyTrigger(trigger) {
  if (!trigger?.actionClass) throw new Error('trigger mangler actionClass');
  assertValidActionClassForTrigger(trigger.actionClass);
}

export function validateSurveyBodyForPhase1(body) {
  if (body.singleUse?.enabled === true) {
    throw new Error('singleUse må være av for link/inline-undersøkelser');
  }
  if (body.singleUse && typeof body.singleUse.isEncrypted !== 'boolean') {
    throw new Error('singleUse må inkludere isEncrypted (ZSurveySingleUse)');
  }
  if (body.confirmButtonLabel || body.finishButtonLabel || body.requiredLabel) {
    throw new Error('6.2.0: bruk språkressurs og buttonLabel på siste spørsmål, ikke survey-level finish/required');
  }
  if (Array.isArray(body.languages) && body.languages.length > 0) {
    for (const row of body.languages) {
      const lang = row?.language;
      if (!lang?.id || !lang?.workspaceId) {
        throw new Error('languages[].language må være full ressurs med id og workspaceId');
      }
    }
  }
  if (!Array.isArray(body.questions) || body.questions.length === 0) {
    throw new Error('questions mangler');
  }
  const last = body.questions[body.questions.length - 1];
  if (last?.buttonLabel?.default !== 'Send') {
    throw new Error('siste spørsmål må ha buttonLabel «Send»');
  }
}