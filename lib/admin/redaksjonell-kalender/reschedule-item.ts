import 'server-only';

import { rescheduleBlogDraftPublishedAtOnly } from '@/lib/admin/blog-draft-payload-verdict';
import { isEditorialInsight2cE2eMode } from '@/lib/admin/editorial-insight/e2e-mode';
import {
  E2E_CALENDAR_FIXTURE_ITEMS,
  e2eGetCalendarItemSchedule,
  e2eSetCalendarItemSchedule,
} from '@/lib/admin/redaksjonell-kalender/e2e-calendar-store';
import { parseEditorialCalendarItemId } from '@/lib/admin/redaksjonell-kalender/parse-item-id';
import { osloReschedulePreservingTime } from '@/lib/admin/redaksjonell-kalender/reschedule-oslo';
import { validateFutureCalendarAt } from '@/lib/admin/redaksjonell-kalender/validate-future-schedule';
import { getCmsEditorKey, isCmsConfigured } from '@/lib/cms/payload-client';
import { payloadGetPostById } from '@/lib/cms/payload-get-post';
import {
  getNewsletterDraftForAdmin,
  getSomeDraftForAdmin,
  updateNewsletterDraftForAdmin,
  updateSomeDraftForAdmin,
} from '@/lib/admin/publishing-studio/service';

export type RescheduleCalendarItemInput = {
  itemId: string;
  /** ISO dato (YYYY-MM-DD) i Europe/Oslo */
  dayKey: string;
  /** @deprecated Brukes ikke for klokkeslett — lagret tid hentes fra databasen/CMS. */
  previousCalendarAt?: string | null;
  adminUserId: string;
};

export type RescheduleCalendarItemResult =
  | { ok: true; calendarAt: string; idempotent: boolean }
  | { ok: false; status: number; error: string };

function isValidDayKey(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
}

async function loadStoredCalendarAtIso(
  itemId: string,
): Promise<{ ok: true; iso: string | null } | { ok: false; status: number; error: string }> {
  const parsed = parseEditorialCalendarItemId(itemId);
  if (!parsed) {
    return { ok: false, status: 400, error: 'Ukjent kalenderelement.' };
  }

  switch (parsed.channel) {
    case 'blogg': {
      if (!isCmsConfigured() || !getCmsEditorKey()) {
        return { ok: true, iso: null };
      }
      const postRes = await payloadGetPostById(parsed.postId, {
        draft: true,
        apiKey: getCmsEditorKey()!,
      });
      if (!postRes.ok) {
        return {
          ok: false,
          status: postRes.status,
          error: postRes.notFound ? 'Fant ikke bloggutkastet.' : 'Kunne ikke laste bloggutkastet.',
        };
      }
      const publishedAt =
        typeof postRes.doc.publishedAt === 'string' && postRes.doc.publishedAt.trim()
          ? postRes.doc.publishedAt
          : null;
      return { ok: true, iso: publishedAt };
    }
    case 'some': {
      if (parsed.source === 'postiz') {
        return { ok: true, iso: null };
      }
      const existing = await getSomeDraftForAdmin(parsed.draftId);
      if (existing.tableMissing) {
        return { ok: false, status: 503, error: 'SoMe-utkastlagring mangler.' };
      }
      if (!existing.draft) {
        return { ok: false, status: 404, error: 'Fant ikke SoMe-utkastet.' };
      }
      return { ok: true, iso: existing.draft.scheduledAt };
    }
    case 'nyhetsbrev': {
      if (parsed.source === 'listmonk') {
        return { ok: true, iso: null };
      }
      const existing = await getNewsletterDraftForAdmin(parsed.draftId);
      if (existing.tableMissing) {
        return { ok: false, status: 503, error: 'Nyhetsbrev-utkastlagring mangler.' };
      }
      if (!existing.draft) {
        return { ok: false, status: 404, error: 'Fant ikke nyhetsbrev-utkastet.' };
      }
      return { ok: true, iso: existing.draft.scheduledAt };
    }
    default: {
      const _exhaustive: never = parsed;
      return _exhaustive;
    }
  }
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

  if (isEditorialInsight2cE2eMode()) {
    const override = e2eGetCalendarItemSchedule(input.itemId);
    const fixture = E2E_CALENDAR_FIXTURE_ITEMS.find((row) => row.id === input.itemId);
    const storedIso =
      override ??
      fixture?.calendarAt ??
      (typeof input.previousCalendarAt === 'string' ? input.previousCalendarAt : null);

    const converted = osloReschedulePreservingTime(input.dayKey, storedIso, 8);
    if (!converted.ok) {
      return { ok: false, status: 400, error: converted.error };
    }
    const calendarAt = converted.iso;

    const future = validateFutureCalendarAt(calendarAt);
    if (!future.ok) {
      return { ok: false, status: 400, error: future.error };
    }

    e2eSetCalendarItemSchedule(input.itemId, calendarAt);
    return { ok: true, calendarAt, idempotent: false };
  }

  const stored = await loadStoredCalendarAtIso(input.itemId);
  if (!stored.ok) {
    return { ok: false, status: stored.status, error: stored.error };
  }

  const converted = osloReschedulePreservingTime(
    input.dayKey,
    stored.iso ?? input.previousCalendarAt ?? null,
    8,
  );
  if (!converted.ok) {
    return { ok: false, status: 400, error: converted.error };
  }
  const calendarAt = converted.iso;

  const future = validateFutureCalendarAt(calendarAt);
  if (!future.ok) {
    return { ok: false, status: 400, error: future.error };
  }

  switch (parsed.channel) {
    case 'blogg': {
      const result = await rescheduleBlogDraftPublishedAtOnly(parsed.postId, calendarAt);
      if (!result.ok) {
        return { ok: false, status: result.status, error: result.error };
      }
      return { ok: true, calendarAt, idempotent: result.idempotent };
    }
    case 'some': {
      if (parsed.source === 'postiz') {
        return {
          ok: false,
          status: 409,
          error:
            'Dette SoMe-innlegget ligger i Postiz og kan ikke flyttes her. Åpne Postiz for å endre planlagt tid.',
        };
      }
      const existing = await getSomeDraftForAdmin(parsed.draftId);
      if (existing.tableMissing) {
        return { ok: false, status: 503, error: 'SoMe-utkastlagring mangler.' };
      }
      if (!existing.draft) {
        return { ok: false, status: 404, error: 'Fant ikke SoMe-utkastet.' };
      }
      if (existing.draft.workflowStatus === 'avvist') {
        return {
          ok: false,
          status: 409,
          error: 'Avviste SoMe-utkast kan ikke flyttes i kalenderen.',
        };
      }
      const updated = await updateSomeDraftForAdmin(
        parsed.draftId,
        { scheduled_at: calendarAt },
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
      if (parsed.source === 'listmonk') {
        return {
          ok: false,
          status: 409,
          error:
            'Dette nyhetsbrevet ligger i Listmonk og kan ikke flyttes her. Åpne Listmonk for å endre sendetid.',
        };
      }
      const existing = await getNewsletterDraftForAdmin(parsed.draftId);
      if (existing.tableMissing) {
        return { ok: false, status: 503, error: 'Nyhetsbrev-utkastlagring mangler.' };
      }
      if (!existing.draft) {
        return { ok: false, status: 404, error: 'Fant ikke nyhetsbrev-utkastet.' };
      }
      if (existing.draft.workflowStatus === 'avvist') {
        return {
          ok: false,
          status: 409,
          error: 'Avviste nyhetsbrev-utkast kan ikke flyttes i kalenderen.',
        };
      }
      const updated = await updateNewsletterDraftForAdmin(
        parsed.draftId,
        { scheduled_at: calendarAt },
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