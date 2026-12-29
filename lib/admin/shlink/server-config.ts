import 'server-only';

import { DEFAULT_SHLINK_BASE_URL } from '@/lib/admin/shlink/defaults';

export { DEFAULT_SHLINK_BASE_URL } from '@/lib/admin/shlink/defaults';

export type ShlinkServerConfig = {
  baseUrl: string;
  apiKey: string | null;
  configured: boolean;
};

export function getShlinkServerConfig(): ShlinkServerConfig {
  const baseUrlRaw = process.env.SHLINK_BASE_URL?.trim();
  const baseUrl = (baseUrlRaw || DEFAULT_SHLINK_BASE_URL).replace(/\/+$/, '');
  const apiKey = process.env.SHLINK_API_KEY?.trim() || null;
  return {
    baseUrl,
    apiKey,
    configured: Boolean(apiKey),
  };
}