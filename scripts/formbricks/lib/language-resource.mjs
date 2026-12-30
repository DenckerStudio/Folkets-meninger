const NB_MANUAL_SETUP_MESSAGE =
  'Fant ingen norsk språkressurs på languages[] til noen eksisterende undersøkelse i workspace. ' +
  'Koble norsk bokmål (nb / nb-NO) til minst én undersøkelse i Formbricks — skriptet kopierer languages[] derfra. ' +
  'Workspace-standard alene er ikke nok. Språk-API (/management/languages) finnes ikke på Formbricks 6.2.0-instansen vår.';

function readSurveyRows(data) {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object' && Array.isArray(data.data)) return data.data;
  return [];
}

const NORWEGIAN_LANGUAGE_CODES = new Set(['nb', 'no', 'nb-no', 'no-no']);

function normalizeLanguageCode(value) {
  if (typeof value !== 'string') return '';
  return value.trim().toLowerCase();
}

export function languageCodeMatches(lang) {
  if (!lang || typeof lang !== 'object') return false;
  const code = normalizeLanguageCode(lang.code);
  const alias = normalizeLanguageCode(lang.alias);
  return NORWEGIAN_LANGUAGE_CODES.has(code) || NORWEGIAN_LANGUAGE_CODES.has(alias);
}

export function pickNbLanguageEntry(survey) {
  const rows = survey?.languages;
  if (!Array.isArray(rows)) return null;
  for (const entry of rows) {
    const lang = entry?.language ?? entry;
    if (languageCodeMatches(lang)) {
      return {
        default: true,
        enabled: true,
        language: lang,
        productOverwrites: nbProductOverwrites(entry?.productOverwrites),
      };
    }
  }
  return null;
}

/** Formbricks SDK/UI: «Required» → norsk når språkressurs kobles til survey. */
function nbProductOverwrites(existing) {
  const requiredNb = { default: 'Påkrevd' };
  const finishNb = { default: 'Send' };
  return {
    ...(existing && typeof existing === 'object' ? existing : {}),
    required: requiredNb,
    required_error: requiredNb,
    requiredError: requiredNb,
    finish: finishNb,
    finishButtonLabel: finishNb,
  };
}

/**
 * Henter nb-språk fra languages[] på eksisterende surveys (management GET).
 * @param {(pathname: string, options?: object) => Promise<unknown>} management
 */
async function forEachSurveyInWorkspace(management, workspaceId, visit) {
  const listJson = await management('/api/v1/management/surveys?limit=250');
  const summaries = readSurveyRows(listJson);

  for (const summary of summaries) {
    if (workspaceId && summary?.workspaceId && summary.workspaceId !== workspaceId) continue;
    let survey = summary;
    if (summary?.id && (!summary.languages || summary.languages.length === 0)) {
      try {
        survey = await management(`/api/v1/management/surveys/${encodeURIComponent(summary.id)}`);
      } catch {
        // bruk summary
      }
    }
    const stop = await visit(survey);
    if (stop) return;
  }
}

/**
 * @param {(pathname: string, options?: object) => Promise<unknown>} management
 */
export async function workspaceHasNbLanguageResource(management, workspaceId) {
  let found = false;
  await forEachSurveyInWorkspace(management, workspaceId, (survey) => {
    if (pickNbLanguageEntry(survey)) {
      found = true;
      return true;
    }
    return false;
  });
  return found;
}

export async function resolveNbSurveyLanguageSettings(management, workspaceId) {
  let picked = null;
  await forEachSurveyInWorkspace(management, workspaceId, (survey) => {
    picked = pickNbLanguageEntry(survey);
    return Boolean(picked?.language?.id);
  });
  if (picked?.language?.id) return [picked];
  throw new Error(NB_MANUAL_SETUP_MESSAGE);
}

export { NB_MANUAL_SETUP_MESSAGE };