import { routes } from '@/lib/routes';

/** Offentlig behandlingsansvarlig — vises på /personvern, /vilkar og tilsvarende. */
export const DATA_CONTROLLER = {
  responsibleName: 'Mathias Dencker',
  privacyContactPath: `${routes.innspill}?kategori=personvern`,
} as const;

export function formatPublicResponsibleLine(): string {
  return `${DATA_CONTROLLER.responsibleName} er behandlingsansvarlig.`;
}