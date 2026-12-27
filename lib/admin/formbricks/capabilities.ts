import type { FormbricksAdminCapabilities, FormbricksApiCapability } from '@/lib/admin/formbricks/types';
import { getFormbricksServerConfig } from '@/lib/admin/formbricks/server-config';

const BASE_CAPABILITIES: Omit<FormbricksApiCapability, 'supported'>[] = [
  {
    id: 'list_surveys',
    label: 'Liste undersøkelser',
    docsPath: '/docs/api-reference/management-api--survey/get-surveys',
  },
  {
    id: 'get_survey',
    label: 'Hent undersøkelse med spørsmål',
    docsPath: '/docs/api-reference/management-api--survey/get-survey',
  },
  {
    id: 'list_responses',
    label: 'Liste svar på undersøkelse',
    docsPath: '/docs/api-reference/management-api--response/get-responses',
  },
  {
    id: 'create_survey',
    label: 'Opprette undersøkelse som utkast',
    docsPath: '/docs/api-reference/management-api--survey/create-survey',
  },
  {
    id: 'update_survey_status',
    label: 'Starte, pause og avslutte undersøkelse',
    docsPath: '/docs/api-reference/management-api--survey/update-survey',
  },
];

export function loadFormbricksAdminCapabilities(): FormbricksAdminCapabilities {
  const config = getFormbricksServerConfig();
  const configured = config.configured && Boolean(config.apiKey);
  const workspaceReady = Boolean(config.workspaceId);

  const capabilities: FormbricksApiCapability[] = BASE_CAPABILITIES.map((cap) => {
    if (!configured) {
      return {
        ...cap,
        supported: false,
        reason: 'FORMBRICKS_API_KEY mangler på serveren.',
      };
    }
    if (cap.id === 'create_survey' && !workspaceReady) {
      return {
        ...cap,
        supported: false,
        reason:
          'Mangler workspace-/miljø-ID (sett FORMBRICKS_WORKSPACE_ID eller FORMBRICKS_ENVIRONMENT_ID).',
      };
    }
    return { ...cap, supported: true };
  });

  return {
    appUrl: config.appUrl,
    configured,
    capabilities,
  };
}

export function formbricksDocsUrl(appUrl: string, docsPath: string): string {
  const base = appUrl.replace(/\/+$/, '');
  return `${base}${docsPath.startsWith('/') ? docsPath : `/${docsPath}`}`;
}