import { validateFutureCalendarAt } from '@/lib/admin/redaksjonell-kalender/validate-future-schedule';

function normalizeScheduledAt(value: string | null | undefined): string {
  return value?.trim() ?? '';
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
  const previous = normalizeScheduledAt(input.existingScheduledAt);
  if (previous && previous === next) {
    return { ok: true };
  }
  return validateFutureCalendarAt(next, input.nowMs);
}