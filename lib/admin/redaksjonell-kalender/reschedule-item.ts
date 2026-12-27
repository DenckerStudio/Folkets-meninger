import 'server-only';

import { scheduleBlogDraftPayload } from '@/lib/admin/blog-draft-payload-verdict';
import { isEditorialInsight2cE2eMode } from '@/lib/admin/editorial-insight/e2e-mode';
import {
  e2eGetCalendarItemSchedule,
  e2eSetCalendarItemSchedule,
} from '@/lib/admin/redaksjonell-kalender/e2e-calendar-store';
import { parseEditorialCalendarItemId } from '@/lib/admin/redaksjonell-kalender/parse-item-id';
import { updateNewsletterDraftForAdmin, updateSomeDraftForAdmin } from '@/lib/admin/publishing-studio/service';
import { osloLocalDateTimeToUtcDate } from '@/lib/format/oslo-datetime';

export type RescheduleCalendarItemInput = {
  itemId: string;
  /** ISO dato (YYYY-MM-DD) i Europe/Oslo */
  dayKey: string;
  adminUserId: string;
};

export type RescheduleCalendarItemResult =
  | { ok: true; calendarAt: string; idempotent: boolean }
  | { ok: false; status: number; error: string };

function isValidDayKey(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
}

function osloMorningUtcIso(dayKey: string, hour = 8): string {
  const utc = osloLocalDateTimeToUtcDate(`${dayKey.trim()}T${String(hour).padStart(2, '0')}:00`);
  return (utc ?? new Date()).toISOString();
}

export async function rescheduleEditorialCalendarItem(
  input: RescheduleCalendarItemInput,
): Promise<RescheduleCalendarItemResult> {
  if (!isValidDayKey(input.dayKey)) {
    return { ok: false, status: 400, error: 'Ugyldig dato.' };
  }

  const parsed = parseEditorialCalendarItemId(input.itemId);
  if (!parsed) {
    return { ok: false, status: 400, error: 'Ukjent kalenderelement.' };
  }

  const calendarAt = osloMorningUtcIso(input.dayKey, 8);

  if (isEditorialInsight2cE2eMode()) {
    e2eSetCalendarItemSchedule(input.itemId, calendarAt);
    return { ok: true, calendarAt, idempotent: false };
  }

  switch (parsed.channel) {
    case 'blogg': {
      const result = await scheduleBlogDraftPayload(parsed.postId, calendarAt);
      if (!result.ok) {
        return { ok: false, status: result.status, error: result.error };
      }
      return { ok: true, calendarAt, idempotent: result.idempotent };
    }
    case 'some': {
      const updated = await updateSomeDraftForAdmin(
        parsed.draftId,
        { scheduled_at: calendarAt, workflow_status: 'scheduled' },
        input.adminUserId,
      );
      if (updated.tableMissing) {
        return { ok: false, status: 503, error: 'SoMe-utkastlagring mangler.' };
      }
      if (!updated.draft) {
        return { ok: false, status: 404, error: 'Fant ikke SoMe-utkastet.' };
      }
      return { ok: true, calendarAt, idempotent: false };
    }
    case 'nyhetsbrev': {
      const updated = await updateNewsletterDraftForAdmin(
        parsed.draftId,
        { scheduled_at: calendarAt, workflow_status: 'scheduled' },
        input.adminUserId,
      );
      if (updated.tableMissing) {
        return { ok: false, status: 503, error: 'Nyhetsbrev-utkastlagring mangler.' };
      }
      if (!updated.draft) {
        return { ok: false, status: 404, error: 'Fant ikke nyhetsbrev-utkastet.' };
      }
      return { ok: true, calendarAt, idempotent: false };
    }
    default: {
      const _exhaustive: never = parsed;
      return _exhaustive;
    }
  }
}

export function readRescheduledCalendarAtForE2e(itemId: string): string | null {
  return e2eGetCalendarItemSchedule(itemId);
}