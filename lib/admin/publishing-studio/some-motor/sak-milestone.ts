import type { StortingetSakDetail } from '@/lib/stortinget';
import { getLastPastVoteEventDate } from '@/lib/sak-voting-window';
import { formatCalendarDayKeyNb } from '@/lib/format/date';

export type SakMilestoneKind = 'vote' | 'soon' | 'hearing' | 'summary' | 'interest';

export type ParsedSakMilestone = {
  kind: SakMilestoneKind;
  date?: string;
};

const KIND_RANK: Record<SakMilestoneKind, number> = {
  vote: 40,
  soon: 30,
  hearing: 28,
  summary: 22,
  interest: 10,
};

export function formatSakMilestone(kind: SakMilestoneKind, dateIso?: string): string {
  if (kind === 'interest') return 'interest';
  const day = dateIso?.trim().slice(0, 10);
  if (!day) return `${kind}:unknown`;
  return `${kind}:${day}`;
}

export function parseSakMilestone(raw: string | null | undefined): ParsedSakMilestone | null {
  if (!raw?.trim()) return null;
  const value = raw.trim();
  if (value === 'interest') return { kind: 'interest' };
  if (value === 'vote:legacy') return { kind: 'vote' };
  if (value === 'soon:legacy') return { kind: 'soon' };
  const match = /^(vote|soon|hearing|summary):(\d{4}-\d{2}-\d{2})$/.exec(value);
  if (!match) return null;
  return { kind: match[1] as SakMilestoneKind, date: match[2] };
}

export function sakMilestoneRank(milestone: string): number {
  const parsed = parseSakMilestone(milestone);
  if (!parsed) return 0;
  return KIND_RANK[parsed.kind] ?? 0;
}

export function milestoneFromGenerationFingerprint(
  fingerprint: string | null | undefined,
): string | null {
  if (!fingerprint?.trim()) return null;
  const base = fingerprint.trim().replace(/:(x|bluesky)$/i, '');
  const match = /^sak:[^:]+:(.+)$/.exec(base);
  if (match?.[1]) return match[1];

  if (/^(traffic|search:sak):/.test(base)) return 'interest';

  const leg = /^stortinget:[^:]+:(recent_vote|voting_soon|recent_sync)$/.exec(base);
  if (leg) {
    if (leg[1] === 'recent_vote') return 'vote:legacy';
    if (leg[1] === 'voting_soon') return 'soon:legacy';
    return 'interest';
  }

  return null;
}

export function buildSakGenerationFingerprint(
  issueId: string,
  milestone: string,
  channel: string,
): string {
  return `sak:${issueId}:${milestone}:${channel}`;
}

export function resolveSakMilestoneFromIssueData(args: {
  detail: StortingetSakDetail | null;
  votingClosesAt: string | null;
  ferdigbehandlet: boolean | null;
  now: Date;
  lookbackDays: number;
}): string {
  const pastStart = new Date(args.now);
  pastStart.setDate(pastStart.getDate() - args.lookbackDays);

  const votedAt = getLastPastVoteEventDate(args.detail, args.now);
  if (votedAt && votedAt.getTime() >= pastStart.getTime()) {
    return formatSakMilestone('vote', votedAt.toISOString());
  }

  if (args.ferdigbehandlet !== true && args.votingClosesAt) {
    const closes = new Date(args.votingClosesAt);
    if (!Number.isNaN(closes.getTime()) && closes.getTime() >= args.now.getTime()) {
      return formatSakMilestone('soon', closes.toISOString());
    }
  }

  return formatSakMilestone('interest');
}

export function shouldAllowSakDraftForMilestone(args: {
  newMilestone: string;
  existingMilestones: string[];
}): { allow: boolean; detail: string } {
  const existing = args.existingMilestones
    .map((m) => parseSakMilestone(m))
    .filter((m): m is ParsedSakMilestone => m != null);

  if (existing.length === 0) {
    return { allow: true, detail: 'Ingen tidligere utkast for saken.' };
  }

  const next = parseSakMilestone(args.newMilestone);
  if (!next) {
    return { allow: false, detail: 'Ugyldig milepæl.' };
  }

  const nextRank = sakMilestoneRank(args.newMilestone);
  const maxExistingRank = Math.max(
    ...args.existingMilestones.map((m) => sakMilestoneRank(m)),
    0,
  );

  if (next.kind === 'vote') {
    const hadVote = existing.some((e) => e.kind === 'vote');
    const hadSameVote = existing.some((e) => e.kind === 'vote' && e.date === next.date);
    if (hadSameVote || hadVote) {
      return { allow: false, detail: 'Utkast for votering finnes allerede for saken.' };
    }
    const hadSoonOrInterest = existing.some((e) => e.kind === 'soon' || e.kind === 'interest');
    if (hadSoonOrInterest) {
      return {
        allow: true,
        detail: 'Ny milepæl: faktisk votering etter tidligere «snart»/trafikk-utkast.',
      };
    }
    if (maxExistingRank >= nextRank) {
      return { allow: false, detail: 'Saken har allerede et utkast for en tilsvarende milepæl.' };
    }
    return { allow: true, detail: 'Ny voteringsmilepæl.' };
  }

  if (next.kind === 'soon' || next.kind === 'hearing') {
    const hadSame = existing.some(
      (e) => e.kind === next.kind && e.date === next.date,
    );
    if (hadSame) {
      return { allow: false, detail: 'Utkast for samme frist/hendelse finnes allerede.' };
    }
    if (maxExistingRank > nextRank) {
      return { allow: false, detail: 'Saken har allerede et utkast med nyere hendelse.' };
    }
    if (existing.every((e) => e.kind === 'interest')) {
      return { allow: true, detail: 'Konkret hendelse erstatter generelt trafikk-/søke-utkast.' };
    }
    if (nextRank > maxExistingRank) {
      return { allow: true, detail: 'Nyere hendelsesmilepæl.' };
    }
    return { allow: false, detail: 'Saken har allerede et aktivt utkast.' };
  }

  if (next.kind === 'summary' || next.kind === 'interest') {
    if (maxExistingRank >= nextRank) {
      return {
        allow: false,
        detail: 'Saken har allerede et utkast — venter på tydeligere ny hendelse (votering/høring).',
      };
    }
    return { allow: true, detail: 'Første utkast for saken.' };
  }

  return { allow: false, detail: 'Duplikat.' };
}

export function formatMilestoneLabel(milestone: string): string {
  const parsed = parseSakMilestone(milestone);
  if (!parsed) return milestone;
  if (parsed.kind === 'interest') return 'Interesse / trafikk';
  const date = parsed.date ? formatCalendarDayKeyNb(parsed.date) : '';
  switch (parsed.kind) {
    case 'vote':
      return `Votering ${date}`.trim();
    case 'soon':
      return `Votering planlagt ${date}`.trim();
    case 'hearing':
      return `Høringsfrist ${date}`.trim();
    case 'summary':
      return `Nytt sammendrag ${date}`.trim();
    default: {
      const _exhaustive: never = parsed.kind;
      return _exhaustive;
    }
  }
}