import type { ChatHearing } from '@/lib/chat/stortinget-tools';

const DEFAULT_COMMITTEE_KEY = 'ukjent-komite';

export function committeeKeyForHearing(hearing: Pick<ChatHearing, 'committee'>): string {
  const name = hearing.committee?.trim();
  return name ? name.toLocaleLowerCase('nb-NO') : DEFAULT_COMMITTEE_KEY;
}

/** Velger høringer med frist snart — maks `maxPerCommittee` per komité. */
export function pickHearingsForWeeklyNewsletter(
  hearings: readonly ChatHearing[],
  maxPerCommittee = 2,
): ChatHearing[] {
  const perCommittee = new Map<string, number>();
  const picked: ChatHearing[] = [];

  for (const hearing of hearings) {
    const key = committeeKeyForHearing(hearing);
    const used = perCommittee.get(key) ?? 0;
    if (used >= maxPerCommittee) continue;
    perCommittee.set(key, used + 1);
    picked.push(hearing);
  }

  return picked;
}