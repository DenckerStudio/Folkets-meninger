import type { AdminOpsToolConfig, AdminOpsToolId } from '@/lib/admin/ops-tools/admin-ops-tools-config';
import {
  loadAdminOpsToolsConfig,
  visibleAdminOpsTools,
} from '@/lib/admin/ops-tools/admin-ops-tools-config';
import { adminHubRoutes } from '@/lib/admin/hub-routes';

export type AdminOpsToolPlacement = 'statistikk' | 'publisering' | 'innsikt' | 'research';

const PLACEMENT_BY_ID: Record<AdminOpsToolId, AdminOpsToolPlacement | 'skip'> = {
  oppetid: 'statistikk',
  serverovervaking: 'statistikk',
  'docker-logger': 'statistikk',
  nyhetsbrev: 'publisering',
  'sosiale-medier': 'publisering',
  kortlenker: 'publisering',
  undersokelser: 'innsikt',
  'ai-minne': 'research',
};

export function adminOpsToolPlacement(id: AdminOpsToolId): AdminOpsToolPlacement | null {
  const placement = PLACEMENT_BY_ID[id];
  return placement === 'skip' ? null : placement;
}

export function loadAdminOpsToolsForPlacement(
  placement: AdminOpsToolPlacement,
): AdminOpsToolConfig[] {
  return visibleAdminOpsTools(loadAdminOpsToolsConfig()).filter(
    (tool) => adminOpsToolPlacement(tool.id) === placement,
  );
}

/** Videresend gamle /verktoy?tab=… til ny administrasjonsrute. */
export function mapVerktoyQueryToDestination(search: string): string {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const tab = params.get('tab')?.trim() ?? '';

  switch (tab) {
    case 'kortlenker':
      return `${adminHubRoutes.innhold.publiseringsstudio}?verktoy=kortlenker`;
    case 'undersokelser':
      return `${adminHubRoutes.innsikt}?verktoy=undersokelser`;
    case 'ai-minne':
      return `${adminHubRoutes.data.research}?verktoy=ai-minne`;
    case 'nyhetsbrev':
      return `${adminHubRoutes.innhold.publiseringsstudio}?verktoy=nyhetsbrev`;
    case 'sosiale-medier':
      return `${adminHubRoutes.innhold.publiseringsstudio}?verktoy=sosiale-medier`;
    case 'oppetid':
    case 'serverovervaking':
    case 'docker-logger':
    case '': {
      const next = new URLSearchParams();
      next.set('fane', 'verktoy');
      if (tab) next.set('verktoy', tab);
      return `${adminHubRoutes.statistikk}?${next.toString()}`;
    }
    default: {
      const next = new URLSearchParams();
      next.set('fane', 'verktoy');
      next.set('verktoy', tab);
      return `${adminHubRoutes.statistikk}?${next.toString()}`;
    }
  }
}