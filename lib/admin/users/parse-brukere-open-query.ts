const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** UUID i ?q= åpner brukerskuff — skal ikke brukes som tekstsøk i tabellen. */
export function parseBrukereOpenUserId(q: string | undefined): string | null {
  const trimmed = q?.trim();
  if (!trimmed || !UUID_RE.test(trimmed)) return null;
  return trimmed;
}