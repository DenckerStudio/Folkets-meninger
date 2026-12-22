const DEFAULT_FORMBRICKS_APP_URL = 'https://svar.heyklever.app';

export function getFormbricksPublicEnvironmentId(): string | null {
  const raw = process.env.NEXT_PUBLIC_FORMBRICKS_ENVIRONMENT_ID;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
}

export function getFormbricksPublicAppUrl(): string {
  const raw = process.env.NEXT_PUBLIC_FORMBRICKS_APP_URL?.trim();
  if (raw) return raw.replace(/\/+$/, '');
  return DEFAULT_FORMBRICKS_APP_URL;
}

export type FormbricksPublicConfig = {
  environmentId: string;
  appUrl: string;
};

export function getFormbricksPublicConfig(): FormbricksPublicConfig | null {
  const environmentId = getFormbricksPublicEnvironmentId();
  if (!environmentId) return null;
  return {
    environmentId,
    appUrl: getFormbricksPublicAppUrl(),
  };
}