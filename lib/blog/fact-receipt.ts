export const BLOG_FACT_RECEIPT_MAX_CHARS = 8_000;

export function normalizeBlogFactReceipt(raw: string): string {
  return raw.trim().slice(0, BLOG_FACT_RECEIPT_MAX_CHARS);
}

/** Parse optional n8n `fact_receipt` / `factReceipt` (string or simple { text } object). */
export function parseBlogFactReceiptInput(
  body: Record<string, unknown>,
): { ok: true; value: string | undefined } | { ok: false; error: string } {
  const raw =
    body.fact_receipt !== undefined
      ? body.fact_receipt
      : body.factReceipt !== undefined
        ? body.factReceipt
        : undefined;

  if (raw === undefined || raw === null) {
    return { ok: true, value: undefined };
  }

  if (typeof raw === 'string') {
    const normalized = normalizeBlogFactReceipt(raw);
    return { ok: true, value: normalized || undefined };
  }

  if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
    const text = (raw as { text?: unknown }).text;
    if (typeof text === 'string') {
      const normalized = normalizeBlogFactReceipt(text);
      return { ok: true, value: normalized || undefined };
    }
  }

  return { ok: false, error: 'fact_receipt må være en streng eller { text: string }' };
}