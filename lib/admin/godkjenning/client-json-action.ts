export type AdminJsonActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const DEFAULT_FAIL = 'Handlingen feilet.';

export async function runAdminJsonAction<T extends { error?: string }>(
  input: RequestInfo | URL,
  init?: RequestInit,
  failMessage = DEFAULT_FAIL,
): Promise<AdminJsonActionResult<T>> {
  try {
    const res = await fetch(input, init);
    let json: T;
    try {
      json = (await res.json()) as T;
    } catch {
      return { ok: false, error: 'Kunne ikke lese svar fra serveren.' };
    }
    if (!res.ok) {
      const message = typeof json.error === 'string' && json.error.trim() ? json.error.trim() : failMessage;
      return { ok: false, error: message };
    }
    return { ok: true, data: json };
  } catch {
    return { ok: false, error: 'Nettverksfeil.' };
  }
}

export function finishAdminJsonAction<T extends { error?: string }>(
  result: AdminJsonActionResult<T>,
  handlers: {
    setError: (message: string) => void;
    onQueueRefresh: () => void;
    onSuccess?: () => void;
  },
): result is { ok: true; data: T } {
  if (!result.ok) {
    handlers.setError(result.error);
    handlers.onQueueRefresh();
    return false;
  }
  handlers.onSuccess?.();
  return true;
}