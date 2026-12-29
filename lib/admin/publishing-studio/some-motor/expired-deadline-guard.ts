import { NB_DATE_RE, parseNorwegianDate } from '@/lib/admin/publishing-studio/some-motor/norwegian-date';

/** Frist / hendelse formulert som fortsatt relevant (ikke historisk «ble vedtatt 10. november»). */
const UPCOMING_DEADLINE_NEAR_DATE_RE =
  /\b(høringsfrist(?:en)?|frist(?:en)?(?:\s+for)?|senest|innen|med frist|frist for innspill)\b/i;

const PAST_EVENT_NEAR_DATE_RE = /\b(vedtok|vedtatt|ble vedtatt|var|gjennomførte|avsluttet)\b/i;

function endOfOsloDayUtc(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59));
}

export function textPresentsExpiredDeadline(text: string, now = new Date()): string | null {
  const t = text.replace(/\s+/g, ' ').trim();
  if (!t) return null;

  for (const match of t.matchAll(NB_DATE_RE)) {
    const d = parseNorwegianDate(match[1] ?? '', match[2] ?? '', match[3] ?? '');
    if (!d) continue;
    if (d.getTime() > endOfOsloDayUtc(now).getTime()) continue;

    const start = Math.max(0, (match.index ?? 0) - 72);
    const end = Math.min(t.length, (match.index ?? 0) + match[0].length + 48);
    const window = t.slice(start, end);

    if (PAST_EVENT_NEAR_DATE_RE.test(window) && !UPCOMING_DEADLINE_NEAR_DATE_RE.test(window)) {
      continue;
    }
    if (!UPCOMING_DEADLINE_NEAR_DATE_RE.test(window)) continue;

    return 'Teksten oppgir en utløpt frist eller hendelsesdato som om den fortsatt gjelder.';
  }

  return null;
}