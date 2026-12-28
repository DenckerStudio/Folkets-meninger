import { validateFutureCalendarAt } from '@/lib/admin/redaksjonell-kalender/validate-future-schedule';

function parseScheduledInstantMs(value: string | null | undefined): number | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  return Number.isNaN(ms) ? null : ms;
}

export function scheduledInstantsEqual(a: string, b: string): boolean {
  const aMs = parseScheduledInstantMs(a);
  const bMs = parseScheduledInstantMs(b);
  if (aMs === null || bMs === null) return false;
  return aMs === bMs;
}

/** Validerer scheduled_at i PATCH — ignorerer uendret verdi; nye tidspunkter må ligge i fremtiden. */
export function validatePublishingScheduledAtPatch(input: {
  existingScheduledAt: string | null | undefined;
  patchScheduledAt: unknown;
  nowMs?: number;
}): { ok: true } | { ok: false; error: string } {
  if (input.patchScheduledAt === undefined) {
    return { ok: true };
  }
  if (input.patchScheduledAt === null) {
    return { ok: true };
  }
  if (typeof input.patchScheduledAt !== 'string') {
    return { ok: false, error: 'Ugyldig planlagt tidspunkt.' };
  }
  const next = input.patchScheduledAt.trim();
  if (!next) {
    return { ok: true };
  }
  const previous = input.existingScheduledAt?.trim() ?? '';
  if (previous && scheduledInstantsEqual(previous, next)) {
    return { ok: true };
  }
  return validateFutureCalendarAt(next, input.nowMs);
}