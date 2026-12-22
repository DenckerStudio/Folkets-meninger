import 'server-only';

const DEFAULT_FORMBRICKS_APP_URL = 'https://svar.heyklever.app';

export type FormbricksServerConfig = {
  appUrl: string;
  apiKey: string | null;
  environmentId: string | null;
  configured: boolean;
};

export function getFormbricksServerConfig(): FormbricksServerConfig {
  const appUrlRaw = process.env.FORMBRICKS_APP_URL?.trim();
  const appUrl = (appUrlRaw || DEFAULT_FORMBRICKS_APP_URL).replace(/\/+$/, '');
  const apiKey = process.env.FORMBRICKS_API_KEY?.trim() || null;
  const environmentId = process.env.FORMBRICKS_ENVIRONMENT_ID?.trim() || null;
  return {
    appUrl,
    apiKey,
    environmentId,
    configured: Boolean(apiKey),
  };
}