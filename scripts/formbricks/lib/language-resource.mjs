const NB_MANUAL_SETUP_MESSAGE =
  'Fant ingen norsk (nb/no) språkressurs på eksisterende undersøkelser i workspace. ' +
  'Sett norsk bokmål som standardspråk i Formbricks, eller opprett minst én undersøkelse med nb i languages[], ' +
  'før du kjører skriptet. Språk-API (/management/languages) finnes ikke på Formbricks 6.2.0-instansen vår.';

function readSurveyRows(data) {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object' && Array.isArray(data.data)) return data.data;
  return [];
}

function languageCodeMatches(lang) {
  if (!lang || typeof lang !== 'object') return false;
  const code = lang.code;
  const alias = lang.alias;
  return code === 'no' || code === 'nb' || alias === 'nb' || alias === 'no';
}

function pickNbLanguageEntry(survey) {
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
export async function resolveNbSurveyLanguageSettings(management, workspaceId) {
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
    const picked = pickNbLanguageEntry(survey);
    if (picked?.language?.id) return [picked];
  }

  throw new Error(NB_MANUAL_SETUP_MESSAGE);
}

export { NB_MANUAL_SETUP_MESSAGE };