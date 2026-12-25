import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';

export type AdminOpsToolId =
  | 'feilsporing'
  | 'oppetid'
  | 'nyhetsbrev'
  | 'ai-minne'
  | 'seo-ytelse'
  | 'serverovervaking'
  | 'docker-logger'
  | 'sosiale-medier'
  | 'undersokelser'
  | 'kortlenker';

export type AdminOpsToolPanelKind = 'iframe' | 'formbricks' | 'shlink' | 'hindsight';

export type AdminOpsToolDefinition = {
  id: AdminOpsToolId;
  label: string;
  toolName: string;
  description: string;
  envVar: string;
  panelKind?: AdminOpsToolPanelKind;
  /** Når satt: fane vises bare om URL er validert (ikke tom-tilstand). */
  hideTabWhenUnconfigured?: boolean;
};

export type AdminOpsToolConfig = AdminOpsToolDefinition & {
  url: string | null;
};

/** Fast rekkefølge for faner — URL leses fra miljø ved runtime (server). */
export const ADMIN_OPS_TOOL_DEFINITIONS: readonly AdminOpsToolDefinition[] = [
  {
    id: 'feilsporing',
    label: 'Feilsporing',
    toolName: 'GlitchTip',
    description: 'Overvåk og triager feil og unntak fra produksjon.',
    envVar: 'GLITCHTIP_ADMIN_URL',
  },
  {
    id: 'oppetid',
    label: 'Oppetid',
    toolName: 'Uptime Kuma',
    description: 'Status på tjenester, varsler og historikk for oppetid.',
    envVar: 'UPTIME_KUMA_ADMIN_URL',
  },
  {
    id: 'nyhetsbrev',
    label: 'Nyhetsbrev',
    toolName: 'Listmonk',
    description: 'Administrer abonnenter, kampanjer og utsendelser.',
    envVar: 'LISTMONK_ADMIN_URL',
  },
  {
    id: 'ai-minne',
    label: 'AI-minne',
    toolName: 'Hindsight',
    description:
      'Søk i og legg til felles AI-minne for drift, produkt og redaksjon.',
    envVar: 'HINDSIGHT_ADMIN_URL',
    panelKind: 'hindsight',
  },
  {
    id: 'seo-ytelse',
    label: 'SEO & Ytelse',
    toolName: 'Unlighthouse',
    description: 'Ytelses- og SEO-gjennomgang av offentlige sider.',
    envVar: 'UNLIGHTHOUSE_ADMIN_URL',
  },
  {
    id: 'serverovervaking',
    label: 'Serverovervåkning',
    toolName: 'Beszel',
    description: 'Ressursbruk og helsesjekk på servere og containere.',
    envVar: 'BESZEL_ADMIN_URL',
    hideTabWhenUnconfigured: true,
  },
  {
    id: 'docker-logger',
    label: 'Docker-logger',
    toolName: 'Dozzle',
    description: 'Les containerlogger i sanntid uten SSH.',
    envVar: 'DOZZLE_ADMIN_URL',
    hideTabWhenUnconfigured: true,
  },
  {
    id: 'sosiale-medier',
    label: 'Sosiale medier',
    toolName: 'Postiz',
    description: 'Planlegg og publiser innlegg på sosiale kanaler.',
    envVar: 'POSTIZ_ADMIN_URL',
    hideTabWhenUnconfigured: true,
  },
  {
    id: 'undersokelser',
    label: 'Undersøkelser',
    toolName: 'Formbricks',
    description:
      'Oversikt over mikro-undersøkelser og anonyme besøksundersøkelser på folkets-meninger.no.',
    envVar: 'FORMBRICKS_APP_URL',
    panelKind: 'formbricks',
  },
  {
    id: 'kortlenker',
    label: 'Kortlenker',
    toolName: 'Shlink',
    description: 'Administrer kortlenker for nyhetsbrev, sosiale medier og kampanjer.',
    envVar: 'SHLINK_BASE_URL',
    panelKind: 'shlink',
  },
] as const;

function envValue(envVar: string): string | undefined {
  return process.env[envVar];
}

/** Leser og validerer alle driftsverktøy-URL-er (kun på server). */
export function loadAdminOpsToolsConfig(): AdminOpsToolConfig[] {
  return ADMIN_OPS_TOOL_DEFINITIONS.map((definition) => ({
    ...definition,
    panelKind: definition.panelKind ?? 'iframe',
    url: validateAdminToolUrl(envValue(definition.envVar)),
  }));
}

/** Faner som skal rendres i admin — valgfrie verktøy uten URL utelates. */
export function visibleAdminOpsTools(tools: readonly AdminOpsToolConfig[]): AdminOpsToolConfig[] {
  return tools.filter((tool) => !tool.hideTabWhenUnconfigured || tool.url !== null);
}

export function loadAdminOpsToolsForPage(): AdminOpsToolConfig[] {
  return visibleAdminOpsTools(loadAdminOpsToolsConfig());
}

export function resolveAdminOpsToolTabId(
  tabParam: string | null | undefined,
  tools: readonly AdminOpsToolConfig[],
): AdminOpsToolId {
  const ids = new Set(tools.map((tool) => tool.id));
  if (tabParam && ids.has(tabParam as AdminOpsToolId)) {
    return tabParam as AdminOpsToolId;
  }
  const firstConfigured = tools.find((tool) => tool.url)?.id;
  if (firstConfigured) return firstConfigured;
  return tools[0]?.id ?? 'feilsporing';
}