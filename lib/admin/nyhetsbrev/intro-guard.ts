import type { NyhetsbrevWeekStats } from '@/lib/admin/nyhetsbrev/types';

const RELATIVE_TIME_RE =
  /\b(i dag|i går|i morgen|denne uka|denne uken|forrige uke|neste uke|nettopp|nylig|i det siste)\b/i;
const URL_RE = /https?:\/\/|www\./i;
const USERNAME_RE = /@[\w.]{3,}/;

export type IntroGuardResult =
  | { ok: true; text: string }
  | { ok: false; reason: string; stripped: string };

export function guardNyhetsbrevIntroText(input: {
  text: string;
  stats: NyhetsbrevWeekStats;
  allowedNumbers: number[];
}): IntroGuardResult {
  const trimmed = input.text.trim();
  if (!trimmed) {
    return { ok: true, text: '' };
  }

  if (RELATIVE_TIME_RE.test(trimmed)) {
    return { ok: false, reason: 'Innledningen inneholder relative tidsuttrykk.', stripped: '' };
  }
  if (URL_RE.test(trimmed)) {
    return { ok: false, reason: 'Innledningen inneholder lenker.', stripped: '' };
  }
  if (USERNAME_RE.test(trimmed)) {
    return { ok: false, reason: 'Innledningen inneholder brukernavn.', stripped: '' };
  }

  const numbersInText = [...trimmed.matchAll(/\d[\d\s.,]*/g)]
    .map((match) => Number.parseInt(match[0].replace(/\D/g, ''), 10))
    .filter((value) => Number.isFinite(value) && value > 0);

  const allowed = new Set([...input.allowedNumbers, input.stats.newUsers, input.stats.votesCast]);
  for (const value of numbersInText) {
    if (!allowed.has(value)) {
      return {
        ok: false,
        reason: 'Innledningen inneholder tall som ikke finnes i datakildene.',
        stripped: '',
      };
    }
  }

  return { ok: true, text: trimmed };
}