export const EDITORIAL_INSIGHT_FETCH_TIMEOUT_MS = 4_500;

export async function fetchWithEditorialInsightTimeout(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), EDITORIAL_INSIGHT_FETCH_TIMEOUT_MS);
  const outerSignal = init?.signal;
  if (outerSignal) {
    if (outerSignal.aborted) {
      clearTimeout(timeout);
      controller.abort();
    } else {
      outerSignal.addEventListener('abort', () => controller.abort(), { once: true });
    }
  }
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}