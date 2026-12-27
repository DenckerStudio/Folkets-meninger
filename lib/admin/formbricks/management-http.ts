import 'server-only';

import { getFormbricksServerConfig } from '@/lib/admin/formbricks/server-config';

export type FormbricksFetchFn = typeof fetch;

export type FormbricksManagementError = {
  status: number;
  message: string;
};

export async function formbricksManagementRequest(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    apiKey: string;
    appUrl: string;
    fetchImpl?: FormbricksFetchFn;
  },
): Promise<{ ok: true; data: unknown } | { ok: false; error: FormbricksManagementError }> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const url = `${options.appUrl.replace(/\/+$/, '')}${path}`;
  const headers: Record<string, string> = {
    'x-api-key': options.apiKey,
    Accept: 'application/json',
  };
  let body: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let res: Response;
  try {
    res = await fetchImpl(url, {
      method: options.method ?? 'GET',
      headers,
      body,
      cache: 'no-store',
    });
  } catch {
    return {
      ok: false,
      error: { status: 0, message: 'Nettverksfeil mot Formbricks' },
    };
  }

  let json: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      json = JSON.parse(text) as unknown;
    } catch {
      json = null;
    }
  }

  if (!res.ok) {
    let message = `Formbricks svarte med HTTP ${res.status}`;
    if (json && typeof json === 'object' && 'message' in json) {
      const m = (json as { message?: unknown }).message;
      if (typeof m === 'string' && m.trim()) message = m.trim();
    } else if (text.trim()) {
      message = text.trim().slice(0, 240);
    }
    return { ok: false, error: { status: res.status, message } };
  }

  return { ok: true, data: json };
}

export function resolveFormbricksManagementConfig(): {
  apiKey: string;
  appUrl: string;
  workspaceId: string | null;
} | null {
  const config = getFormbricksServerConfig();
  if (!config.configured || !config.apiKey) return null;
  const workspaceId =
    config.workspaceId ??
    config.environmentId ??
    process.env.NEXT_PUBLIC_FORMBRICKS_WORKSPACE_ID?.trim() ??
    process.env.NEXT_PUBLIC_FORMBRICKS_ENVIRONMENT_ID?.trim() ??
    null;
  return {
    apiKey: config.apiKey,
    appUrl: config.appUrl,
    workspaceId,
  };
}

export function readListData(payload: unknown): unknown[] {
  if (!payload || typeof payload !== 'object') return [];
  const data = (payload as { data?: unknown }).data;
  return Array.isArray(data) ? data : [];
}

export function readResponseTotal(payload: unknown): number | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as Record<string, unknown>;
  if (typeof record.total === 'number' && Number.isFinite(record.total)) {
    return record.total;
  }
  const meta = record.meta;
  if (meta && typeof meta === 'object') {
    const total = (meta as Record<string, unknown>).total;
    if (typeof total === 'number' && Number.isFinite(total)) return total;
  }
  return readListData(payload).length;
}