export type FormbricksParsedResponse = {
  id: string;
  surveyId: string;
  createdAt: string;
  finished: boolean;
  data: Record<string, unknown>;
};

export function parseFormbricksResponses(rawList: unknown[]): FormbricksParsedResponse[] {
  const rows: FormbricksParsedResponse[] = [];
  for (const raw of rawList) {
    if (!raw || typeof raw !== 'object') continue;
    const record = raw as Record<string, unknown>;
    const id = typeof record.id === 'string' ? record.id : '';
    const surveyId = typeof record.surveyId === 'string' ? record.surveyId : '';
    const createdAt = typeof record.createdAt === 'string' ? record.createdAt : '';
    if (!id || !surveyId || !createdAt) continue;
    const data =
      record.data && typeof record.data === 'object'
        ? (record.data as Record<string, unknown>)
        : {};
    rows.push({
      id,
      surveyId,
      createdAt,
      finished: record.finished === true,
      data,
    });
  }
  return rows;
}

export function filterResponsesByPeriod(
  responses: FormbricksParsedResponse[],
  periodDays: number | null,
  now = new Date(),
): FormbricksParsedResponse[] {
  if (periodDays === null) return responses;
  const sinceMs = now.getTime() - periodDays * 86_400_000;
  return responses.filter((row) => {
    const ts = Date.parse(row.createdAt);
    return Number.isFinite(ts) && ts >= sinceMs;
  });
}

export function normalizeAnswerValues(value: unknown): string[] {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : [];
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return [String(value)];
  }
  if (Array.isArray(value)) {
    const strings: string[] = [];
    for (const item of value) {
      strings.push(...normalizeAnswerValues(item));
    }
    return strings;
  }
  return [];
}