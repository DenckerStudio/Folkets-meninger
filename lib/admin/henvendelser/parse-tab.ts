import { isHenvendelseTab, type HenvendelseTab } from '@/lib/admin/henvendelser/workflow-status';

export function parseHenvendelserPageTab(
  value: string | string[] | undefined,
): HenvendelseTab {
  const raw = Array.isArray(value) ? value[0] : value;
  if (isHenvendelseTab(raw)) return raw;
  if (raw === 'kontaktmeldinger') return 'kontakt';
  return 'innspill';
}