import type { SakVotering } from '@/lib/alignment/types';
import type { SakTreatmentStatus } from '@/lib/sak-status';
import { PARTY_LABELS } from '@/lib/stortinget-votering-rag';
import {
  isProtocolVotering,
  sakVoteringTimeMs,
  voteringDecidedCount,
} from '@/lib/stortinget-voteringer';
import type { VoteringsresultatRow } from '@/lib/sammenlign/votering-results';
import { partyAttendanceStats } from '@/lib/sammenlign/votering-results';

export type PartyVoteBucket = 'for' | 'mot' | 'delt' | 'ikke_tilstede';

export type PartyStemmekartRow = {
  partyId: string;
  partyLabel: string;
  bucket: PartyVoteBucket;
  for: number;
  mot: number;
  ikkeTilstede: number;
  total: number;
};

export type StemmekartOutcomeKind =
  | 'vedtatt'
  | 'ikke_vedtatt'
  | 'under_behandling'
  | 'ingen_votering';

export type StemmekartTotals = {
  for: number;
  mot: number;
  ikkeTilstede: number;
  /** Avgitte stemmer (for + mot). */
  decided: number;
  /** Alle representanter i tellingen (for + mot + ikke til stede, ellers decided). */
  representantTotal: number;
  forPercent: number;
  motPercent: number;
  ikkeTilstedePercent: number;
};

export type StemmekartVoteringOption = {
  voteringId: string;
  label: string;
  tema: string;
  isPrimary: boolean;
  vedtatt: boolean | null;
};

export type StemmekartVoteringModel = {
  voteringId: string;
  tema: string;
  totals: StemmekartTotals | null;
  outcome: { kind: StemmekartOutcomeKind; label: string };
  parties: PartyStemmekartRow[];
  hasPartyBreakdown: boolean;
  vedtakstekst: string | null;
};

export type StemmekartBundle = {
  primaryVoteringId: string | null;
  options: StemmekartVoteringOption[];
  byVoteringId: Record<string, StemmekartVoteringModel>;
  emptyMessage: string | null;
};

const PARTY_SORT_ORDER = Object.keys(PARTY_LABELS);

function percent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

export function classifyPartyVoteBucket(stats: {
  for: number;
  mot: number;
  ikke_tilstede: number;
}): PartyVoteBucket {
  const { for: f, mot: m, ikke_tilstede: absent } = stats;
  if (f > 0 && m > 0) return 'delt';
  if (f > 0 && m === 0) return 'for';
  if (m > 0 && f === 0) return 'mot';
  if (absent > 0) return 'ikke_tilstede';
  return 'ikke_tilstede';
}

export function aggregatePartyStemmekartRows(rows: VoteringsresultatRow[]): PartyStemmekartRow[] {
  const partyIds = new Set<string>();
  for (const row of rows) {
    const id = String(row.representant?.parti?.id ?? '').trim();
    if (id) partyIds.add(id);
  }

  const out: PartyStemmekartRow[] = [];
  for (const partyId of partyIds) {
    const stats = partyAttendanceStats(rows, partyId);
    if (stats.total <= 0) continue;
    const bucket = classifyPartyVoteBucket(stats);
    out.push({
      partyId,
      partyLabel: PARTY_LABELS[partyId] ?? partyId,
      bucket,
      for: stats.for,
      mot: stats.mot,
      ikkeTilstede: stats.ikke_tilstede,
      total: stats.total,
    });
  }

  return sortPartyStemmekartRows(out, 'party');
}

export function sortPartyStemmekartRows(
  rows: PartyStemmekartRow[],
  mode: 'party' | 'bucket',
): PartyStemmekartRow[] {
  const bucketRank: Record<PartyVoteBucket, number> = {
    for: 0,
    mot: 1,
    delt: 2,
    ikke_tilstede: 3,
  };

  return rows.slice().sort((a, b) => {
    if (mode === 'bucket') {
      const bucketDiff = bucketRank[a.bucket] - bucketRank[b.bucket];
      if (bucketDiff !== 0) return bucketDiff;
    }
    const orderA = PARTY_SORT_ORDER.indexOf(a.partyId);
    const orderB = PARTY_SORT_ORDER.indexOf(b.partyId);
    const rankA = orderA >= 0 ? orderA : 999;
    const rankB = orderB >= 0 ? orderB : 999;
    if (rankA !== rankB) return rankA - rankB;
    return a.partyLabel.localeCompare(b.partyLabel, 'nb');
  });
}

export function groupPartiesByBucket(
  rows: PartyStemmekartRow[],
): Record<PartyVoteBucket, PartyStemmekartRow[]> {
  const grouped: Record<PartyVoteBucket, PartyStemmekartRow[]> = {
    for: [],
    mot: [],
    delt: [],
    ikke_tilstede: [],
  };
  for (const row of sortPartyStemmekartRows(rows, 'bucket')) {
    grouped[row.bucket].push(row);
  }
  return grouped;
}

function stemmekartRepresentantTotal(forCount: number, motCount: number, absent: number): number {
  const chamber = forCount + motCount + absent;
  if (chamber > 0) return chamber;
  const decided = forCount + motCount;
  return Math.max(decided, 1);
}

export function buildStemmekartTotals(votering: SakVotering): StemmekartTotals | null {
  const decided = voteringDecidedCount(votering);
  if (decided <= 0) return null;
  const forCount = Math.max(0, votering.antall_for ?? 0);
  const motCount = Math.max(0, votering.antall_mot ?? 0);
  const absent = Math.max(0, votering.antall_ikke_tilstede ?? 0);
  const decidedDenom = forCount + motCount;
  const representantTotal = stemmekartRepresentantTotal(forCount, motCount, absent);
  return {
    for: forCount,
    mot: motCount,
    ikkeTilstede: absent,
    decided: decidedDenom,
    representantTotal,
    forPercent: percent(forCount, representantTotal),
    motPercent: percent(motCount, representantTotal),
    ikkeTilstedePercent: percent(absent, representantTotal),
  };
}

/** Sum of the three majority-bar segment widths (should be ~100 when absent > 0). */
export function stemmekartMajorityBarWidthSum(totals: StemmekartTotals): number {
  return totals.forPercent + totals.motPercent + totals.ikkeTilstedePercent;
}

export function formatStemmekartVoteringLabel(votering: SakVotering): string {
  const tema = votering.votering_tema?.trim();
  if (!tema) return `Votering ${votering.votering_id}`;
  if (tema.length <= 72) return tema;
  return `${tema.slice(0, 69).trimEnd()}…`;
}

export function selectVoteringerForStemmekart(
  voteringer: SakVotering[],
  max = 12,
): SakVotering[] {
  const substantive = voteringer.filter((v) => !isProtocolVotering(v));
  const pool = substantive.length > 0 ? substantive : voteringer;
  const sorted = pool
    .slice()
    .sort(
      (a, b) =>
        (sakVoteringTimeMs(b) ?? 0) - (sakVoteringTimeMs(a) ?? 0) ||
        (b.votering_id ?? 0) - (a.votering_id ?? 0),
    );
  return sorted.slice(0, max);
}

export function buildStemmekartOptions(
  voteringer: SakVotering[],
  primary: SakVotering | null,
): StemmekartVoteringOption[] {
  const primaryId = primary ? String(primary.votering_id) : null;
  return selectVoteringerForStemmekart(voteringer).map((v) => ({
    voteringId: String(v.votering_id),
    label: formatStemmekartVoteringLabel(v),
    tema: v.votering_tema?.trim() || 'Votering',
    isPrimary: primaryId != null && String(v.votering_id) === primaryId,
    vedtatt: typeof v.vedtatt === 'boolean' ? v.vedtatt : null,
  }));
}

export function stemmekartEmptyMessage(
  voteringer: SakVotering[],
  treatmentStatus: SakTreatmentStatus,
): string | null {
  if (voteringer.length === 0) {
    return treatmentStatus === 'pending'
      ? 'Saken er under behandling i Stortinget. Stemmekart vises når det foreligger voteringer med registrerte stemmer.'
      : 'Ingen votering er registrert hos Stortinget for denne saken ennå.';
  }
  const substantive = voteringer.some((v) => !isProtocolVotering(v) && voteringDecidedCount(v) > 0);
  if (!substantive) {
    return treatmentStatus === 'pending'
      ? 'Under behandling i komité — ingen substantive voteringer med tellbare stemmer ennå.'
      : 'Ikke votert over ennå med elektronisk personlig votering i dataene vi har.';
  }
  return null;
}