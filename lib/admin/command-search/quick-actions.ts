import { adminHubRoutes } from '@/lib/admin/hub-routes';
import type { AdminCommandQuickActionId } from '@/lib/admin/command-search/types';

export type AdminCommandQuickActionDefinition = {
  id: AdminCommandQuickActionId;
  label: string;
  description: string;
  keywords: string[];
  confirmLabel: string;
};

export const ADMIN_COMMAND_QUICK_ACTIONS: AdminCommandQuickActionDefinition[] = [
  {
    id: 'shlink-open',
    label: 'Opprett kortlenke',
    description: 'Åpner Shlink-panelet for å lage en ny kortlenke.',
    keywords: ['shlink', 'kortlenke', 'lenke', 'url'],
    confirmLabel: 'Åpne kortlenker',
  },
  {
    id: 'weekly-newsletter-draft',
    label: 'Generer ukens nyhetsbrev (utkast)',
    description: 'Lager et lokalt nyhetsbrev-utkast — sendes aldri automatisk.',
    keywords: ['nyhetsbrev', 'newsletter', 'uke', 'listmonk'],
    confirmLabel: 'Generer utkast',
  },
  {
    id: 'revalidate-home',
    label: 'Oppdater forside-cache',
    description:
      'Ber fm-web om å hente fersk forside (samme REVALIDATE_SECRET som CMS/blogg-revalidering).',
    keywords: ['forside', 'cache', 'revalidate', 'isr'],
    confirmLabel: 'Oppdater forside',
  },
];

export function adminQuickActionHref(id: AdminCommandQuickActionId): string | null {
  switch (id) {
    case 'shlink-open':
      return `${adminHubRoutes.innhold.publiseringsstudio}?verktoy=kortlenker`;
    case 'weekly-newsletter-draft':
      return `${adminHubRoutes.innhold.publiseringsstudio}?fane=nyhetsbrev`;
    default:
      return null;
  }
}

export function isAdminCommandQuickActionId(value: string): value is AdminCommandQuickActionId {
  return ADMIN_COMMAND_QUICK_ACTIONS.some((row) => row.id === value);
}