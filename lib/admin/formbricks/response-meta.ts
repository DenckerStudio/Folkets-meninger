function readFiniteNumber(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return value;
}

export function readResponseTotal(payload: unknown): number | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as Record<string, unknown>;

  const direct =
    readFiniteNumber(record.total) ??
    readFiniteNumber(record.totalCount) ??
    readFiniteNumber(record.totalResponses);
  if (direct !== null) return direct;

  for (const key of ['meta', 'pagination'] as const) {
    const nested = record[key];
    if (!nested || typeof nested !== 'object') continue;
    const nestedRecord = nested as Record<string, unknown>;
    const total =
      readFiniteNumber(nestedRecord.total) ??
      readFiniteNumber(nestedRecord.totalCount) ??
      readFiniteNumber(nestedRecord.totalResponses);
    if (total !== null) return total;
  }

  return null;
}