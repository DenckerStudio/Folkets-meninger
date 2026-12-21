export const STEMME_PLUS_SUBSCRIPTION_MIN_NOK = 30;
export const STEMME_PLUS_SUBSCRIPTION_MAX_NOK = 10_000;
export const ONE_TIME_DONATION_MIN_NOK = 30;
export const ONE_TIME_DONATION_MAX_NOK = 50_000;

export const STEMME_PLUS_QUICK_AMOUNTS_NOK = [30, 59, 100] as const;
export const DONATION_QUICK_AMOUNTS_NOK = [50, 100, 250] as const;

type ParseOk = { ok: true; amountNok: number };
type ParseErr = { ok: false; error: string };

function parseWholeNok(
  raw: unknown,
  opts: { min: number; max: number; label: string },
): ParseOk | ParseErr {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: false, error: `Oppgi et beløp for ${opts.label}.` };
  }

  let n: number;
  if (typeof raw === 'number') {
    n = raw;
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!/^-?\d+$/.test(trimmed)) {
      return { ok: false, error: 'Beløpet må være et heltall i kroner, uten desimaler.' };
    }
    n = Number(trimmed);
  } else {
    return { ok: false, error: 'Beløpet må være et heltall i kroner, uten desimaler.' };
  }

  if (!Number.isFinite(n) || !Number.isInteger(n)) {
    return { ok: false, error: 'Beløpet må være et heltall i kroner, uten desimaler.' };
  }

  if (n < opts.min) {
    return {
      ok: false,
      error: `Minimumsbeløpet er ${opts.min.toLocaleString('nb-NO')} kr.`,
    };
  }
  if (n > opts.max) {
    return {
      ok: false,
      error: `Maksimumsbeløpet er ${opts.max.toLocaleString('nb-NO')} kr.`,
    };
  }

  return { ok: true, amountNok: n };
}

export function parseStemmePlusSubscriptionAmountNok(body: unknown): ParseOk | ParseErr {
  const amount =
    body && typeof body === 'object' && 'amountNok' in body
      ? (body as { amountNok: unknown }).amountNok
      : undefined;
  return parseWholeNok(amount, {
    min: STEMME_PLUS_SUBSCRIPTION_MIN_NOK,
    max: STEMME_PLUS_SUBSCRIPTION_MAX_NOK,
    label: 'månedlig abonnement',
  });
}

export function parseOneTimeDonationAmountNok(body: unknown): ParseOk | ParseErr {
  const amount =
    body && typeof body === 'object' && 'amountNok' in body
      ? (body as { amountNok: unknown }).amountNok
      : undefined;
  return parseWholeNok(amount, {
    min: ONE_TIME_DONATION_MIN_NOK,
    max: ONE_TIME_DONATION_MAX_NOK,
    label: 'donasjonen',
  });
}