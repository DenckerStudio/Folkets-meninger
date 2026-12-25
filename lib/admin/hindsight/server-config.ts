import 'server-only';

import {
  normalizeHindsightApiBaseUrl,
  resolveHindsightAdminUrl,
  resolveHindsightBankId,
  type HindsightRuntimeConfig,
} from '@/lib/admin/hindsight/hindsight-admin-shared';

export type HindsightServerConfig = {
  apiUrl: string | null;
  apiKey: string | null;
  bankId: string;
  adminUrl: string;
  configured: boolean;
};

export function getHindsightServerConfig(): HindsightServerConfig {
  const apiUrl = normalizeHindsightApiBaseUrl(process.env.HINDSIGHT_API_URL);
  const apiKey = process.env.HINDSIGHT_API_KEY?.trim() || null;
  const bankId = resolveHindsightBankId(process.env.HINDSIGHT_BANK_ID);
  const adminUrl = resolveHindsightAdminUrl(process.env.HINDSIGHT_ADMIN_URL);
  return {
    apiUrl,
    apiKey,
    bankId,
    adminUrl,
    configured: Boolean(apiUrl && apiKey),
  };
}

export function toHindsightRuntimeConfig(
  config: HindsightServerConfig,
): HindsightRuntimeConfig | null {
  if (!config.configured || !config.apiUrl || !config.apiKey) {
    return null;
  }
  return {
    apiUrl: config.apiUrl,
    apiKey: config.apiKey,
    bankId: config.bankId,
    adminUrl: config.adminUrl,
  };
}