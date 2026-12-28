import { stortingetUrl, type StortingetFormat } from '@/lib/stortinget-utils';
import type { SakVotering } from '@/lib/alignment/types';

type VoteringerResponse = {
  sak_id?: number;
  sak_votering_liste?: SakVotering[] | null;
};

const PROTOCOL_RE = /vedlegges protokollen/i;
const LAW_WHOLE_RE = /lovens overskrift og loven i sin helhet/i;

function asList(raw: SakVotering[] | SakVotering | null | undefined): SakVotering[] {
  if (!raw) return [];
  return Array.isArray(raw) ? raw : [raw];
}

export function isProtocolVotering(votering: SakVotering): boolean {
  return PROTOCOL_RE.test(votering.votering_tema ?? '');
}

export function isLawWholeVotering(votering: SakVotering): boolean {
  return LAW_WHOLE_RE.test(votering.votering_tema ?? '');
}

export function voteringDecidedCount(votering: SakVotering): number {
  const forCount = votering.antall_for ?? 0;
  const againstCount = votering.antall_mot ?? 0;
  if (forCount < 0 || againstCount < 0) return 0;
  return forCount + againstCount;
}

function voteringTimeMs(votering: SakVotering): number {
  const raw = votering.votering_tid ?? '';
  const match = raw.match(/\/Date\((\d+)/);
  if (match?.[1]) return Number.parseInt(match[1], 10);
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Parsed votering timestamp for sorting and filtering; `null` when missing or invalid. */
export function sakVoteringTimeMs(votering: SakVotering): number | null {
  const ms = voteringTimeMs(votering);
  return ms > 0 ? ms : null;
}

function rankVotering(votering: SakVotering): number {
  let score = 0;
  if (votering.fri_votering) score += 40;
  if (votering.vedtatt) score += 20;
  if (votering.personlig_votering) score += 10;
  if (voteringDecidedCount(votering) >= 80) score += 8;
  else if (voteringDecidedCount(votering) > 0) score += 4;
  if (isLawWholeVotering(votering)) score -= 25;
  if (isProtocolVotering(votering)) score -= 80;
  score += Math.min(10, Math.floor(voteringTimeMs(votering) / 86_400_000) % 10);
  return score;
}

export function pickPrimaryVotering(voteringer: SakVotering[]): SakVotering | null {
  if (voteringer.length === 0) return null;

  const substantive = voteringer.filter((v) => !isProtocolVotering(v));
  const pool = substantive.length > 0 ? substantive : voteringer;

  const withCounts = pool.filter((v) => voteringDecidedCount(v) > 0);
  const ranked = (withCounts.length > 0 ? withCounts : pool)
    .slice()
    .sort((a, b) => rankVotering(b) - rankVotering(a) || voteringTimeMs(b) - voteringTimeMs(a));

  const top = ranked[0];
  if (!top) return null;

  const altId = top.alternativ_votering_id;
  if (altId && altId > 0) {
    const pair = pool.find((v) => v.votering_id === altId);
    if (pair && top.vedtatt === false && pair.vedtatt === true) {
      return pair;
    }
  }

  return top;
}

export async function fetchSakVoteringer(sakId: string): Promise<SakVotering[]> {
  const result = await fetchSakVoteringerForVerification(sakId);
  return result.ok ? result.data : [];
}

export type StortingetVoteringFetchResult =
  | { ok: true; data: SakVotering[] }
  | { ok: false; kind: 'upstream' | 'not_found'; error?: string };

/** Fresh voteringer for blog post-update verification (no ISR cache). */
export async function fetchSakVoteringerForVerification(
  sakId: string,
): Promise<StortingetVoteringFetchResult> {
  try {
    const res = await fetch(
      stortingetUrl('/eksport/voteringer', { sakid: sakId, format: 'json' satisfies StortingetFormat }),
      { cache: 'no-store', signal: AbortSignal.timeout(25_000) },
    );
    if (!res.ok) {
      return {
        ok: false,
        kind: res.status === 404 ? 'not_found' : 'upstream',
        error: `HTTP ${res.status}`,
      };
    }
    const json = (await res.json()) as VoteringerResponse;
    const data = asList(json.sak_votering_liste).filter((v) => typeof v.votering_id === 'number');
    return { ok: true, data };
  } catch (error) {
    console.error('[voteringer] Kunne ikke hente Stortingets voteringer:', error);
    return {
      ok: false,
      kind: 'upstream',
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
