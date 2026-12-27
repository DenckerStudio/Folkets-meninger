import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';

export const HINDSIGHT_OVERVIEW_TIMEOUT_MS = 5_000;
export const HINDSIGHT_RETAIN_TIMEOUT_MS = 25_000;

const DEFAULT_HINDSIGHT_ADMIN_URL = 'https://hindsight.heyklever.app';
export const DEFAULT_HINDSIGHT_BANK_ID = 'folkets-meninger';

export type HindsightFetchFn = typeof fetch;

export type HindsightRuntimeConfig = {
  apiUrl: string;
  apiKey: string;
  bankId: string;
  adminUrl: string;
};

export type HindsightHealthStatus = {
  ok: boolean;
  status: string | null;
  error?: string;
};

export type HindsightBankRow = {
  id: string;
  name: string | null;
};

export type HindsightRecallResultRow = {
  id: string;
  text: string;
  documentId: string | null;
};

export type HindsightRetainInput = {
  content: string;
  documentId?: string;
  context?: string;
  bankId?: string;
};

export function normalizeHindsightApiBaseUrl(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  return trimmed.replace(/\/+$/, '');
}

export function resolveHindsightBankId(raw: string | null | undefined): string {
  const trimmed = raw?.trim();
  return trimmed || DEFAULT_HINDSIGHT_BANK_ID;
}

export function resolveHindsightAdminUrl(raw: string | null | undefined): string {
  const validated = validateAdminToolUrl(raw);
  if (validated) return validated.replace(/\/+$/, '');
  const fallback = validateAdminToolUrl(DEFAULT_HINDSIGHT_ADMIN_URL);
  return fallback?.replace(/\/+$/, '') ?? DEFAULT_HINDSIGHT_ADMIN_URL;
}

export function validateHindsightRecallQuery(query: string): string | null {
  const trimmed = query.trim();
  if (!trimmed) return 'Søketekst må fylles ut';
  if (trimmed.length > 4_000) return 'Søketekst er for lang (maks 4000 tegn)';
  return null;
}

export function validateHindsightRetainInput(input: HindsightRetainInput): string | null {
  const content = input.content.trim();
  if (!content) return 'Innhold må fylles ut';
  if (content.length > 20_000) return 'Innholdet er for langt (maks 20 000 tegn)';
  const documentId = input.documentId?.trim();
  if (documentId && documentId.length > 256) {
    return 'Dokument-ID er for lang (maks 256 tegn)';
  }
  const context = input.context?.trim();
  if (context && context.length > 2_000) {
    return 'Kontekst er for lang (maks 2000 tegn)';
  }
  return null;
}

export function parseHindsightHealthBody(json: unknown): HindsightHealthStatus {
  if (!json || typeof json !== 'object') {
    return { ok: false, status: null, error: 'Ugyldig helsesvar' };
  }
  const record = json as Record<string, unknown>;
  const status =
    typeof record.status === 'string'
      ? record.status
      : typeof record.health === 'string'
        ? record.health
        : null;
  const healthy =
    status === 'healthy' || record.healthy === true || record.ok === true;
  return {
    ok: healthy,
    status,
    error: healthy ? undefined : 'Hindsight rapporterer ikke som frisk',
  };
}

export function parseHindsightBankRows(json: unknown): HindsightBankRow[] {
  const list = Array.isArray(json)
    ? json
    : json && typeof json === 'object' && Array.isArray((json as { banks?: unknown }).banks)
      ? ((json as { banks: unknown[] }).banks ?? [])
      : json && typeof json === 'object' && Array.isArray((json as { data?: unknown }).data)
        ? ((json as { data: unknown[] }).data ?? [])
        : [];

  return list
    .map((row): HindsightBankRow | null => {
      if (!row || typeof row !== 'object') return null;
      const record = row as Record<string, unknown>;
      const id =
        typeof record.id === 'string'
          ? record.id
          : typeof record.bank_id === 'string'
            ? record.bank_id
            : '';
      if (!id) return null;
      const name = typeof record.name === 'string' ? record.name : null;
      return { id, name };
    })
    .filter((row): row is HindsightBankRow => row !== null);
}

export function validateHindsightMemoryId(memoryId: string): string | null {
  const trimmed = memoryId.trim();
  if (!trimmed) return 'Minne-ID må fylles ut';
  if (trimmed.length > 256) return 'Minne-ID er for lang';
  return null;
}

export function parseHindsightMemoryRow(json: unknown): HindsightRecallResultRow | null {
  if (!json || typeof json !== 'object') return null;
  const record = json as Record<string, unknown>;
  const nested =
    record.memory && typeof record.memory === 'object'
      ? (record.memory as Record<string, unknown>)
      : record;
  const id = typeof nested.id === 'string' ? nested.id : '';
  const text =
    typeof nested.text === 'string'
      ? nested.text
      : typeof nested.content === 'string'
        ? nested.content
        : '';
  if (!id || !text) return null;
  const documentId =
    typeof nested.document_id === 'string'
      ? nested.document_id
      : typeof nested.documentId === 'string'
        ? nested.documentId
        : null;
  return { id, text, documentId };
}

export function parseHindsightRecallRows(json: unknown): HindsightRecallResultRow[] {
  if (!json || typeof json !== 'object') return [];
  const results = (json as { results?: unknown }).results;
  if (!Array.isArray(results)) return [];
  return results
    .map((row): HindsightRecallResultRow | null => {
      if (!row || typeof row !== 'object') return null;
      const record = row as Record<string, unknown>;
      const id = typeof record.id === 'string' ? record.id : '';
      const text = typeof record.text === 'string' ? record.text : '';
      if (!id || !text) return null;
      const documentId =
        typeof record.document_id === 'string'
          ? record.document_id
          : typeof record.documentId === 'string'
            ? record.documentId
            : null;
      return { id, text, documentId };
    })
    .filter((row): row is HindsightRecallResultRow => row !== null);
}

type FetchWithTimeoutOptions = {
  timeoutMs: number;
  fetchImpl?: HindsightFetchFn;
};

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  options: FetchWithTimeoutOptions,
): Promise<Response> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

function authHeaders(apiKey: string): Headers {
  const headers = new Headers();
  headers.set('Authorization', `Bearer ${apiKey}`);
  headers.set('Accept', 'application/json');
  return headers;
}

async function hindsightRequest(
  config: HindsightRuntimeConfig,
  path: string,
  init: RequestInit,
  timeoutMs: number,
  fetchImpl?: HindsightFetchFn,
): Promise<Response> {
  const url = `${config.apiUrl}${path}`;
  const headers = authHeaders(config.apiKey);
  const incoming = new Headers(init.headers);
  incoming.forEach((value, key) => headers.set(key, value));
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  try {
    return await fetchWithTimeout(
      url,
      { ...init, headers, cache: 'no-store' },
      { timeoutMs, fetchImpl },
    );
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('hindsight_timeout');
    }
    throw error;
  }
}

export type HindsightOverviewResult =
  | {
      ok: true;
      configured: false;
      adminUrl: string;
      bankId: string;
      health: null;
      banks: [];
    }
  | {
      ok: true;
      configured: true;
      adminUrl: string;
      bankId: string;
      health: HindsightHealthStatus;
      banks: HindsightBankRow[];
      banksError?: string;
    };

export async function loadHindsightOverviewWithConfig(
  config: HindsightRuntimeConfig | null,
  options?: { fetchImpl?: HindsightFetchFn },
): Promise<HindsightOverviewResult> {
  const adminUrl = config?.adminUrl ?? resolveHindsightAdminUrl(undefined);
  const bankId = config?.bankId ?? DEFAULT_HINDSIGHT_BANK_ID;

  if (!config) {
    return {
      ok: true,
      configured: false,
      adminUrl,
      bankId,
      health: null,
      banks: [],
    };
  }

  let health: HindsightHealthStatus;
  try {
    const res = await hindsightRequest(
      config,
      '/health',
      { method: 'GET' },
      HINDSIGHT_OVERVIEW_TIMEOUT_MS,
      options?.fetchImpl,
    );
    if (!res.ok) {
      health = {
        ok: false,
        status: null,
        error: `Helsesjekk feilet (HTTP ${res.status})`,
      };
    } else {
      try {
        const json: unknown = await res.json();
        health = parseHindsightHealthBody(json);
      } catch {
        health = { ok: false, status: null, error: 'Ugyldig helsesvar' };
      }
    }
  } catch {
    health = { ok: false, status: null, error: 'Hindsight svarte ikke i tide' };
  }

  let banks: HindsightBankRow[] = [];
  let banksError: string | undefined;
  if (health.ok) {
    try {
      const res = await hindsightRequest(
        config,
        '/v1/default/banks',
        { method: 'GET' },
        HINDSIGHT_OVERVIEW_TIMEOUT_MS,
        options?.fetchImpl,
      );
      if (!res.ok) {
        banksError = `Kunne ikke hente banker (HTTP ${res.status})`;
      } else {
        try {
          const json: unknown = await res.json();
          banks = parseHindsightBankRows(json);
        } catch {
          banksError = 'Ugyldig svar ved henting av banker';
        }
      }
    } catch {
      banksError = 'Kunne ikke hente banker i tide';
    }
  }

  return {
    ok: true,
    configured: true,
    adminUrl: config.adminUrl,
    bankId: config.bankId,
    health,
    banks,
    banksError,
  };
}

export type HindsightRecallResult =
  | { ok: true; results: HindsightRecallResultRow[] }
  | { ok: false; error: string; status: number };

export type HindsightMemoryLookupResult =
  | { ok: true; memory: HindsightRecallResultRow }
  | { ok: false; error: string; status: number };

export async function getHindsightMemoryByIdWithConfig(
  config: HindsightRuntimeConfig | null,
  memoryId: string,
  bankId?: string,
  options?: { fetchImpl?: HindsightFetchFn },
): Promise<HindsightMemoryLookupResult> {
  if (!config) {
    return { ok: false, error: 'Hindsight er ikke konfigurert', status: 503 };
  }

  const validationError = validateHindsightMemoryId(memoryId);
  if (validationError) {
    return { ok: false, error: validationError, status: 400 };
  }

  const trimmedId = memoryId.trim();
  const targetBank = resolveHindsightBankId(bankId ?? config.bankId);

  try {
    const res = await hindsightRequest(
      config,
      `/v1/default/banks/${encodeURIComponent(targetBank)}/memories/${encodeURIComponent(trimmedId)}`,
      { method: 'GET' },
      HINDSIGHT_OVERVIEW_TIMEOUT_MS,
      options?.fetchImpl,
    );

    if (res.ok) {
      let json: unknown;
      try {
        json = await res.json();
      } catch {
        return { ok: false, error: 'Ugyldig svar fra Hindsight', status: 502 };
      }
      const memory = parseHindsightMemoryRow(json);
      if (memory) return { ok: true, memory };
    }
  } catch (error) {
    if (error instanceof Error && error.message === 'hindsight_timeout') {
      return { ok: false, error: 'Hindsight svarte ikke i tide', status: 504 };
    }
    return { ok: false, error: 'Kunne ikke nå Hindsight', status: 502 };
  }

  const recall = await recallHindsightMemoriesWithConfig(
    config,
    trimmedId,
    bankId,
    options,
  );
  if (!recall.ok) {
    return { ok: false, error: recall.error, status: recall.status };
  }
  const exact = recall.results.find((row) => row.id === trimmedId);
  if (exact) return { ok: true, memory: exact };
  if (recall.results.length === 1) return { ok: true, memory: recall.results[0]! };
  return { ok: false, error: 'Minnet ble ikke funnet', status: 404 };
}

export async function recallHindsightMemoriesWithConfig(
  config: HindsightRuntimeConfig | null,
  query: string,
  bankId?: string,
  options?: { fetchImpl?: HindsightFetchFn },
): Promise<HindsightRecallResult> {
  if (!config) {
    return { ok: false, error: 'Hindsight er ikke konfigurert', status: 503 };
  }

  const validationError = validateHindsightRecallQuery(query);
  if (validationError) {
    return { ok: false, error: validationError, status: 400 };
  }

  const targetBank = resolveHindsightBankId(bankId ?? config.bankId);

  try {
    const res = await hindsightRequest(
      config,
      `/v1/default/banks/${encodeURIComponent(targetBank)}/memories/recall`,
      {
        method: 'POST',
        body: JSON.stringify({
          query: query.trim(),
          budget: 'mid',
          max_tokens: 2048,
        }),
      },
      HINDSIGHT_OVERVIEW_TIMEOUT_MS,
      options?.fetchImpl,
    );

    if (!res.ok) {
      return {
        ok: false,
        error: `Recall feilet (HTTP ${res.status})`,
        status: res.status >= 500 ? 502 : 400,
      };
    }

    let json: unknown;
    try {
      json = await res.json();
    } catch {
      return { ok: false, error: 'Ugyldig svar fra Hindsight', status: 502 };
    }

    return { ok: true, results: parseHindsightRecallRows(json) };
  } catch (error) {
    if (error instanceof Error && error.message === 'hindsight_timeout') {
      return { ok: false, error: 'Hindsight svarte ikke i tide', status: 504 };
    }
    return { ok: false, error: 'Kunne ikke nå Hindsight', status: 502 };
  }
}

export type HindsightRetainResult =
  | { ok: true; message: string }
  | { ok: false; error: string; status: number };

export async function retainHindsightMemoryWithConfig(
  config: HindsightRuntimeConfig | null,
  input: HindsightRetainInput,
  options?: { fetchImpl?: HindsightFetchFn },
): Promise<HindsightRetainResult> {
  if (!config) {
    return { ok: false, error: 'Hindsight er ikke konfigurert', status: 503 };
  }

  const validationError = validateHindsightRetainInput(input);
  if (validationError) {
    return { ok: false, error: validationError, status: 400 };
  }

  const targetBank = resolveHindsightBankId(input.bankId ?? config.bankId);
  const item: Record<string, string> = { content: input.content.trim() };
  const documentId = input.documentId?.trim();
  if (documentId) item.document_id = documentId;
  const context = input.context?.trim();
  if (context) item.context = context;

  try {
    const res = await hindsightRequest(
      config,
      `/v1/default/banks/${encodeURIComponent(targetBank)}/memories`,
      {
        method: 'POST',
        body: JSON.stringify({
          items: [item],
          async: false,
        }),
      },
      HINDSIGHT_RETAIN_TIMEOUT_MS,
      options?.fetchImpl,
    );

    if (!res.ok) {
      return {
        ok: false,
        error: `Kunne ikke lagre minne (HTTP ${res.status})`,
        status: res.status >= 500 ? 502 : 400,
      };
    }

    return { ok: true, message: 'Faktum lagret i Hindsight' };
  } catch (error) {
    if (error instanceof Error && error.message === 'hindsight_timeout') {
      return { ok: false, error: 'Lagring tok for lang tid — prøv igjen', status: 504 };
    }
    return { ok: false, error: 'Kunne ikke nå Hindsight', status: 502 };
  }
}