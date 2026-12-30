/** @param {(pathname: string, options?: object) => Promise<unknown>} management */

function readLanguageRows(data) {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object' && Array.isArray(data.data)) return data.data;
  return [];
}

function languageCodeMatches(row) {
  const code = row?.code ?? row?.language?.code;
  const alias = row?.alias ?? row?.language?.alias;
  return code === 'no' || alias === 'nb' || code === 'nb';
}

/**
 * Slår opp eksisterende norsk språkressurs for workspace, eller oppretter om API støtter det.
 * Returnerer `languages`-array for survey-body, eller undefined (da må workspace default være nb).
 */
export async function resolveNbSurveyLanguageSettings(management, workspaceId) {
  const listPaths = [
    `/api/v1/management/languages?workspaceId=${encodeURIComponent(workspaceId)}`,
    `/api/v1/management/language?workspaceId=${encodeURIComponent(workspaceId)}`,
  ];

  let languages = [];
  for (const path of listPaths) {
    try {
      languages = readLanguageRows(await management(path));
      if (languages.length) break;
    } catch {
      // try next path
    }
  }

  let resource = languages.find(languageCodeMatches);

  if (!resource?.id) {
    try {
      resource = await management('/api/v1/management/languages', {
        method: 'POST',
        body: {
          workspaceId,
          code: 'no',
          alias: 'nb',
          label: { default: 'Norsk bokmål' },
        },
      });
    } catch {
      return undefined;
    }
  }

  if (!resource?.id || !resource?.workspaceId) {
    return undefined;
  }

  return [
    {
      default: true,
      enabled: true,
      language: resource,
    },
  ];
}