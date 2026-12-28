export const ADMIN_SAK_POLL_TABS = ['saker', 'kandidater'] as const;

export type AdminSakPollTabId = (typeof ADMIN_SAK_POLL_TABS)[number];

const TAB_ALIASES: Record<string, AdminSakPollTabId> = {
  saker: 'saker',
  liste: 'saker',
  kandidater: 'kandidater',
  terskel: 'kandidater',
  'terskel-kandidater': 'kandidater',
};

export function resolveAdminSakPollTabId(raw: string | null | undefined): AdminSakPollTabId {
  const key = (raw ?? '').trim().toLowerCase();
  return TAB_ALIASES[key] ?? 'saker';
}

export function adminSakPollTabQuery(tab: AdminSakPollTabId): string {
  return tab === 'saker' ? '' : `fane=${tab}`;
}