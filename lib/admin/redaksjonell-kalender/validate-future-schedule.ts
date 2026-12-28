const FUTURE_SCHEDULE_ERROR =
  'Planlagt tidspunkt må ligge i fremtiden. Bruk «Publiser nå» for umiddelbar publisering.';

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