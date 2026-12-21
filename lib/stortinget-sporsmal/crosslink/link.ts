import { normalizePollIssueId } from '@/lib/polls/already-exists';
import { sharedEmnerCount } from '@/lib/stortinget-sporsmal/crosslink/emner';
import type {
  IssueCrosslinkContext,
  RelatedSporsmalForIssue,
  SporsmalCrosslinkRow,
  SporsmalIssueLink,
} from '@/lib/stortinget-sporsmal/crosslink/types';

const RELATED_ID_SCORE = 100;
const EMNE_MAIN_BONUS = 12;
const EMNE_PER_MATCH = 8;

function normalizeIssueId(value: string): string | null {
  return normalizePollIssueId(value);
}

function politicianTouchesSporsmal(row: SporsmalCrosslinkRow, politicianIds: readonly string[]): boolean {
  if (politicianIds.length === 0) return true;
  const ids = new Set(politicianIds.map((id) => id.trim()).filter(Boolean));
  if (ids.size === 0) return true;
  for (const key of [row.sporsmalFraId, row.besvartAvId, row.sporsmalTilId]) {
    if (key && ids.has(key)) return true;
  }
  return false;
}

function scoreEmnerMatch(sporsmalEmner: string[], issueEmner: string[]): number {
  const shared = sharedEmnerCount(sporsmalEmner, issueEmner);
  if (shared === 0) return 0;
  let score = shared * EMNE_PER_MATCH;
  const mainIssue = issueEmner[0];
  const mainSporsmal = sporsmalEmner[0];
  if (mainIssue && mainSporsmal && sharedEmnerCount([mainIssue], [mainSporsmal]) > 0) {
    score += EMNE_MAIN_BONUS;
  }
  return score;
}

/** Kobler spørsmål til saker via related_issue_ids og overlappende emner. */
export function linkSporsmalToIssues(
  sporsmalRows: SporsmalCrosslinkRow[],
  issueContexts: IssueCrosslinkContext[],
  options?: { politicianIds?: string[] },
): SporsmalIssueLink[] {
  const issuesById = new Map<string, IssueCrosslinkContext>();
  for (const ctx of issueContexts) {
    const id = normalizeIssueId(ctx.issueId);
    if (!id) continue;
    issuesById.set(id, { issueId: id, emner: ctx.emner });
  }
  const politicianIds = options?.politicianIds ?? [];
  const links: SporsmalIssueLink[] = [];

  for (const row of sporsmalRows) {
    if (!politicianTouchesSporsmal(row, politicianIds)) continue;

    const relatedIds = new Set(
      row.relatedIssueIds.map((id) => normalizeIssueId(id)).filter((id): id is string => Boolean(id)),
    );

    const candidates = new Map<string, { via: SporsmalIssueLink['via']; score: number }>();

    for (const issueId of relatedIds) {
      if (!issuesById.has(issueId)) continue;
      candidates.set(issueId, { via: 'related_issue_ids', score: RELATED_ID_SCORE });
    }

    for (const ctx of issuesById.values()) {
      const emneScore = scoreEmnerMatch(row.emner, ctx.emner);
      if (emneScore <= 0) continue;
      const existing = candidates.get(ctx.issueId);
      if (existing) {
        candidates.set(ctx.issueId, {
          via: 'both',
          score: existing.score + emneScore,
        });
      } else {
        candidates.set(ctx.issueId, { via: 'emner', score: emneScore });
      }
    }

    for (const [issueId, meta] of candidates.entries()) {
      links.push({
        sporsmalId: row.id,
        issueId,
        via: meta.via,
        relevanceScore: meta.score,
      });
    }
  }

  return links.sort((a, b) => b.relevanceScore - a.relevanceScore || b.sporsmalId.localeCompare(a.sporsmalId));
}

export function pickRelatedSporsmalForIssue(
  issue: IssueCrosslinkContext,
  sporsmalRows: SporsmalCrosslinkRow[],
  limit: number,
): RelatedSporsmalForIssue[] {
  const byId = new Map(sporsmalRows.map((row) => [row.id, row]));
  const links = linkSporsmalToIssues(sporsmalRows, [issue]);
  const bestBySporsmal = new Map<string, RelatedSporsmalForIssue>();

  for (const link of links) {
    if (link.issueId !== issue.issueId) continue;
    const row = byId.get(link.sporsmalId);
    if (!row) continue;
    const existing = bestBySporsmal.get(link.sporsmalId);
    if (!existing || link.relevanceScore > existing.relevanceScore) {
      bestBySporsmal.set(link.sporsmalId, {
        sporsmal: row,
        relevanceScore: link.relevanceScore,
        via: link.via,
      });
    }
  }

  return [...bestBySporsmal.values()]
    .sort(
      (a, b) =>
        b.relevanceScore - a.relevanceScore ||
        (b.sporsmal.datertDato ?? '').localeCompare(a.sporsmal.datertDato ?? ''),
    )
    .slice(0, Math.max(0, limit));
}