import type { DriftServiceCard } from '@/lib/admin/drift/types';
import { buildDozzleContainerHref } from '@/lib/admin/drift/dozzle-links';
import { readGlitchTipAdminUrl } from '@/lib/admin/system-health/glitchtip';
import { readN8nAdminUrl } from '@/lib/admin/system-health/n8n';
import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';

type ServiceDefinition = {
  id: string;
  label: string;
  description: string;
  dozzleContainer: string;
  adminUrlEnv?: string;
  adminUrlFallback?: () => string;
};

const SERVICE_DEFINITIONS: readonly ServiceDefinition[] = [
  {
    id: 'fm-web',
    label: 'fm-web',
    description: 'Offentlig Next.js-app (folkets-meninger.no).',
    dozzleContainer: 'fm-web',
  },
  {
    id: 'fm-admin',
    label: 'fm-admin',
    description: 'Admin-hubben du bruker nå.',
    dozzleContainer: 'fm-admin',
  },
  {
    id: 'fm-cms',
    label: 'fm-cms',
    description: 'Payload CMS for blogg og redaksjonelt innhold.',
    dozzleContainer: 'fm-cms',
  },
  {
    id: 'n8n',
    label: 'n8n',
    description: 'Automatiseringer og batch-jobber.',
    dozzleContainer: 'n8n',
    adminUrlFallback: readN8nAdminUrl,
  },
  {
    id: 'glitchtip',
    label: 'GlitchTip',
    description: 'Feilsporing fra produksjon.',
    dozzleContainer: 'glitchtip',
    adminUrlFallback: readGlitchTipAdminUrl,
  },
] as const;

function resolveAdminHref(def: ServiceDefinition): string | null {
  if (def.adminUrlEnv) {
    const validated = validateAdminToolUrl(process.env[def.adminUrlEnv]);
    if (validated) return validated;
  }
  if (def.adminUrlFallback) {
    return def.adminUrlFallback();
  }
  return null;
}

export function loadDriftServiceCards(): DriftServiceCard[] {
  return SERVICE_DEFINITIONS.map((def) => ({
    id: def.id,
    label: def.label,
    description: def.description,
    dozzleHref: buildDozzleContainerHref(def.dozzleContainer),
    externalAdminHref: resolveAdminHref(def),
  }));
}