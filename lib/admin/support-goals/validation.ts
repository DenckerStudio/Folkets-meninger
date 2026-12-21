import type { SupportGoalInput } from '@/lib/admin/support-goals/types';

type Ok = { ok: true; value: SupportGoalInput };
type Err = { ok: false; error: string };

function parseTargetNok(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw > 0) return raw;
  if (typeof raw === 'string' && /^[1-9]\d*$/.test(raw.trim())) return Number(raw.trim());
  return null;
}

function parseIso(raw: unknown): string | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null || raw === '') return null;
  if (typeof raw !== 'string') return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function parseSupportGoalBody(body: unknown, partial = false): Ok | Err {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Ugyldig innhold' };
  }
  const record = body as Record<string, unknown>;

  const title =
    typeof record.title === 'string' ? record.title.trim() : partial ? undefined : '';
  if (title !== undefined && !title) {
    return { ok: false, error: 'Tittel er påkrevd' };
  }

  let description: string | null | undefined;
  if ('description' in record) {
    if (record.description === null || record.description === '') {
      description = null;
    } else if (typeof record.description === 'string') {
      description = record.description.trim() || null;
    } else {
      return { ok: false, error: 'Ugyldig beskrivelse' };
    }
  }

  let target_amount_nok: number | undefined;
  if ('target_amount_nok' in record) {
    const parsed = parseTargetNok(record.target_amount_nok);
    if (parsed == null) {
      return { ok: false, error: 'Målbeløp må være et positivt heltall i kroner' };
    }
    target_amount_nok = parsed;
  } else if (!partial) {
    return { ok: false, error: 'Målbeløp må være et positivt heltall i kroner' };
  }

  const period_start = parseIso(record.period_start);
  if (record.period_start !== undefined && period_start === null) {
    return { ok: false, error: 'Ugyldig startdato' };
  }

  const period_end = parseIso(record.period_end);
  if (record.period_end !== undefined && period_end === null && record.period_end !== null && record.period_end !== '') {
    return { ok: false, error: 'Ugyldig sluttdato' };
  }

  const is_active =
    record.is_active === undefined
      ? undefined
      : record.is_active === true || record.is_active === 'true';

  if (
    period_start &&
    period_end &&
    new Date(period_end).getTime() <= new Date(period_start).getTime()
  ) {
    return { ok: false, error: 'Sluttdato må være etter startdato' };
  }

  return {
    ok: true,
    value: {
      title: title as string,
      description,
      target_amount_nok: target_amount_nok as number,
      period_start: period_start ?? undefined,
      period_end: period_end === undefined ? undefined : period_end,
      is_active,
    },
  };
}