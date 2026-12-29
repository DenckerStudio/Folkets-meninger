export function formatWebDriverError(error: unknown): string {
  if (error === null || error === undefined) return String(error);

  if (typeof error === 'string') return error;

  if (error instanceof Error) {
    const enriched = error as Error & {
      value?: unknown;
      response?: unknown;
      data?: unknown;
      status?: number;
    };

    const parts: string[] = [];
    if (enriched.message && !enriched.message.includes('[object Object]')) {
      parts.push(enriched.message);
    }
    if (enriched.status !== undefined) {
      parts.push(`status=${enriched.status}`);
    }
    for (const key of ['value', 'response', 'data'] as const) {
      const payload = enriched[key];
      if (payload !== undefined) {
        parts.push(`${key}=${safeJson(payload)}`);
      }
    }
    if (parts.length > 0) {
      return parts.join(' | ');
    }
    return enriched.stack ?? enriched.message;
  }

  if (typeof error === 'object') {
    return safeJson(error);
  }

  return String(error);
}

function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}