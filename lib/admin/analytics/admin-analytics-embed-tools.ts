import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';

export type AdminAnalyticsEmbedToolId = 'rybbit' | 'feilsporing' | 'seo-ytelse';

export type AdminAnalyticsEmbedToolDefinition = {
  id: AdminAnalyticsEmbedToolId;
  label: string;
  toolName: string;
  description: string;
  envVar: string;
};

export type AdminAnalyticsEmbedToolConfig = AdminAnalyticsEmbedToolDefinition & {
  url: string | null;
};

/** Innebygde analyseverktøy på /dashboard/admin/statistikk (ikke drift). */
export const ADMIN_ANALYTICS_EMBED_DEFINITIONS: readonly AdminAnalyticsEmbedToolDefinition[] = [
  {
    id: 'rybbit',
    label: 'Rybbit',
    toolName: 'Rybbit',
    description: 'Self-hostet analyse, funneler og maskert session replay.',
    envVar: 'RYBBIT_ADMIN_URL',
  },
  {
    id: 'feilsporing',
    label: 'Feilsporing',
    toolName: 'GlitchTip',
    description: 'Overvåk og triager feil og unntak fra produksjon.',
    envVar: 'GLITCHTIP_ADMIN_URL',
  },
  {
    id: 'seo-ytelse',
    label: 'SEO & Ytelse',
    toolName: 'Unlighthouse',
    description: 'Ytelses- og SEO-gjennomgang av offentlige sider.',
    envVar: 'UNLIGHTHOUSE_ADMIN_URL',
  },
] as const;

function envValue(envVar: string): string | undefined {
  return process.env[envVar];
}

export function loadAdminAnalyticsEmbedTools(): AdminAnalyticsEmbedToolConfig[] {
  return ADMIN_ANALYTICS_EMBED_DEFINITIONS.map((definition) => ({
    ...definition,
    url: validateAdminToolUrl(envValue(definition.envVar)),
  }));
}

export function resolveAdminAnalyticsEmbedTabId(
  tabParam: string | null | undefined,
  tools: readonly AdminAnalyticsEmbedToolConfig[],
): AdminAnalyticsEmbedToolId | null {
  const ids = new Set(tools.map((tool) => tool.id));
  if (tabParam && ids.has(tabParam as AdminAnalyticsEmbedToolId)) {
    return tabParam as AdminAnalyticsEmbedToolId;
  }
  return tools.find((tool) => tool.url)?.id ?? null;
}