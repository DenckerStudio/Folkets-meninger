const FUTURE_SCHEDULE_ERROR =
  'Planlagt tidspunkt må ligge i fremtiden. Velg en senere dag i kalenderen — klokkeslettet fra utkastet beholdes.';

export function validateFutureCalendarAt(
  iso: string,
  nowMs = Date.now(),
): { ok: true } | { ok: false; error: string } {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) {
    return { ok: false, error: 'Ugyldig planlagt tidspunkt.' };
  }
  if (ms <= nowMs) {
    return { ok: false, error: FUTURE_SCHEDULE_ERROR };
  }
  return { ok: true };
}