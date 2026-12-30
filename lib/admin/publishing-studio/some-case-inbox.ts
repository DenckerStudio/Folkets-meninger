import { PUBLISHING_SOME_CHANNELS, type PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import {
  draftHasSubstantivePublishText,
  groupSomeDraftsIntoCaseSuggestions,
  pickBestDraftAmong,
  someCaseSuggestionDisplayTitle,
  type SomeCaseSuggestion,
} from '@/lib/admin/publishing-studio/case-suggestions';
import { resolveCanonicalCaseKey } from '@/lib/admin/publishing-studio/some-motor/canonical-case';
import {
  isSomeQualityGateExplicitlyFailed,
  qualityGateReasons,
} from '@/lib/admin/publishing-studio/some-motor/quality-gate-pass';
import {
  firstLineOfSomeDraftBody,
  type SomeDraftsPlatformFilter,
  type SomeDraftsStatusFilter,
  filterSomeDraftsForInbox,
  someDraftDisplayStatus,
} from '@/lib/admin/publishing-studio/some-drafts-inbox';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';

export const SOME_CASE_INBOX_VISIBLE_DEFAULT = 5;

export const SOME_CASE_INBOX_VISIBLE_BATCH = 5;

export type SuperficialDraftReason =
  | 'empty'
  | 'blocked'
  | 'duplicate'
  | 'milestone_filler'
  | 'placeholder';

export type SuperficialDraftClassification = {
  superficial: boolean;
  reason?: SuperficialDraftReason;
};

export type SomeCaseInboxRow = SomeCaseSuggestion & {
  allDrafts: SomeDraftRow[];
  displayTitle: string;
};

export function caseChannelKey(caseKey: string, channel: PublishingSomeChannel): string {
  return `${caseKey}::${channel}`;
}

export function resolveDraftCaseKey(draft: SomeDraftRow): string {
  return resolveCanonicalCaseKey(draft) ?? draft.caseKey?.trim() ?? `draft:${draft.id}`;
}

export function buildCanonicalDraftIdByCaseChannel(
  drafts: SomeDraftRow[],
): Map<string, string> {
  const pools = new Map<string, SomeDraftRow[]>();
  for (const draft of drafts) {
    if (draft.workflowStatus === 'avvist') continue;
    const ck = resolveDraftCaseKey(draft);
    const key = caseChannelKey(ck, draft.channel);
    const list = pools.get(key) ?? [];
    list.push(draft);
    pools.set(key, list);
  }
  return new Map(
    [...pools.entries()].map(([key, pool]) => {
      const best = pickBestDraftAmong(pool);
      return [key, best?.id ?? ''] as const;
    }).filter(([, id]) => id.length > 0),
  );
}

function gateReasonImpliesMilestoneFiller(reasons: string[]): boolean {
  return reasons.some((r) =>
    /milepæl|Identisk utkast|tilsvarende milepæl|tverrgående dedup/i.test(r),
  );
}

export function classifySomeDraftSuperficial(
  draft: SomeDraftRow,
  canonicalIdByCaseChannel: Map<string, string>,
): SuperficialDraftClassification {
  const preview = firstLineOfSomeDraftBody(draft);
  if (preview === 'Tomt utkast' || !draftHasSubstantivePublishText(draft)) {
    return { superficial: true, reason: 'empty' };
  }
  if (isSomeQualityGateExplicitlyFailed(draft.qualityGate)) {
    const reasons = qualityGateReasons(draft.qualityGate);
    if (gateReasonImpliesMilestoneFiller(reasons)) {
      return { superficial: true, reason: 'milestone_filler' };
    }
    return { superficial: true, reason: 'blocked' };
  }
  const ck = resolveDraftCaseKey(draft);
  const canon = canonicalIdByCaseChannel.get(caseChannelKey(ck, draft.channel));
  if (canon && canon !== draft.id) {
    return { superficial: true, reason: 'duplicate' };
  }
  if (/^Trådtekst genereres/i.test(draft.bodyText.trim())) {
    return { superficial: true, reason: 'placeholder' };
  }
  return { superficial: false };
}

export function classifyAllSomeDrafts(drafts: SomeDraftRow[]): {
  canonicalIdByCaseChannel: Map<string, string>;
  classifications: Map<string, SuperficialDraftClassification>;
  superficialIds: string[];
} {
  const canonicalIdByCaseChannel = buildCanonicalDraftIdByCaseChannel(drafts);
  const classifications = new Map<string, SuperficialDraftClassification>();
  const superficialIds: string[] = [];
  for (const draft of drafts) {
    const c = classifySomeDraftSuperficial(draft, canonicalIdByCaseChannel);
    classifications.set(draft.id, c);
    if (c.superficial) superficialIds.push(draft.id);
  }
  return { canonicalIdByCaseChannel, classifications, superficialIds };
}

/** Non-avvist by default; only avvist when that status filter is active. */
export function filterDraftsForInboxStatusPool(
  drafts: SomeDraftRow[],
  statusFilter: SomeDraftsStatusFilter,
): SomeDraftRow[] {
  if (statusFilter === 'avvist') {
    return drafts.filter((d) => someDraftDisplayStatus(d) === 'avvist');
  }
  return drafts.filter((d) => d.workflowStatus !== 'avvist');
}

export function filterDraftsForCaseInboxDisplay(
  drafts: SomeDraftRow[],
  showHidden: boolean,
  classifications: Map<string, SuperficialDraftClassification>,
  options?: { includeAvvistRegardlessOfSuperficial?: boolean },
): SomeDraftRow[] {
  if (showHidden) return drafts;
  return drafts.filter((d) => {
    if (options?.includeAvvistRegardlessOfSuperficial && d.workflowStatus === 'avvist') {
      return true;
    }
    return !classifications.get(d.id)?.superficial;
  });
}

export function attachAllDraftsToCaseRows(
  drafts: SomeDraftRow[],
  rows: SomeCaseSuggestion[],
): SomeCaseInboxRow[] {
  const byCase = new Map<string, SomeDraftRow[]>();
  for (const draft of drafts) {
    const ck = resolveDraftCaseKey(draft);
    const list = byCase.get(ck) ?? [];
    list.push(draft);
    byCase.set(ck, list);
  }
  return rows.map((row) => ({
    ...row,
    allDrafts: byCase.get(row.caseKey) ?? [],
    displayTitle: someCaseSuggestionDisplayTitle(row),
  }));
}

export function buildSomeCaseInboxRows(
  drafts: SomeDraftRow[],
  showHidden: boolean,
  statusFilter: SomeDraftsStatusFilter = 'alle',
): { rows: SomeCaseInboxRow[]; superficialCount: number; classifications: Map<string, SuperficialDraftClassification> } {
  const activeDrafts = drafts.filter((d) => d.workflowStatus !== 'avvist');
  const { classifications, superficialIds } = classifyAllSomeDrafts(activeDrafts);
  const statusPool = filterDraftsForInboxStatusPool(drafts, statusFilter);
  const visibleDrafts = filterDraftsForCaseInboxDisplay(statusPool, showHidden, classifications, {
    includeAvvistRegardlessOfSuperficial: statusFilter === 'avvist',
  });
  const grouped = groupSomeDraftsIntoCaseSuggestions(visibleDrafts);
  const rows = attachAllDraftsToCaseRows(visibleDrafts, grouped);
  return { rows, superficialCount: superficialIds.length, classifications };
}

export function filterCaseInboxRows(
  rows: SomeCaseInboxRow[],
  query: string,
  platform: SomeDraftsPlatformFilter,
  status: SomeDraftsStatusFilter,
): SomeCaseInboxRow[] {
  const q = query.trim().toLowerCase();
  return rows.filter((row) => {
    const drafts = row.allDrafts;
    const matchesFilters = drafts.some((draft) => {
      const filtered = filterSomeDraftsForInbox([draft], '', platform, status);
      return filtered.length > 0;
    });
    if (!matchesFilters) return false;
    if (!q) return true;
    const haystack = [
      row.displayTitle,
      row.caseKey,
      row.relatedId,
      ...drafts.map((d) => d.bodyText),
      ...drafts.map((d) => firstLineOfSomeDraftBody(d)),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function pickPrimaryDraftForCase(row: SomeCaseInboxRow): SomeDraftRow | null {
  const order: PublishingSomeChannel[] = [...PUBLISHING_SOME_CHANNELS];
  for (const channel of order) {
    const draft = row.draftsByChannel[channel];
    if (draft) return draft;
  }
  return row.allDrafts[0] ?? null;
}

export function caseRowQualityLabel(row: SomeCaseInboxRow): { label: string; detail?: string } {
  if (row.qualityOk) return { label: 'Klar' };
  const detail = row.qualityReasons[0];
  return { label: 'Sperret', detail };
}

export function visibleCaseRowSlice(
  rows: SomeCaseInboxRow[],
  visibleCount: number,
  defaultLimit = SOME_CASE_INBOX_VISIBLE_DEFAULT,
): { visible: SomeCaseInboxRow[]; hiddenCount: number; canShowFewer: boolean } {
  const limit = Math.max(defaultLimit, visibleCount);
  if (rows.length <= limit) {
    return {
      visible: rows,
      hiddenCount: 0,
      canShowFewer: limit > defaultLimit,
    };
  }
  return {
    visible: rows.slice(0, limit),
    hiddenCount: rows.length - limit,
    canShowFewer: limit > defaultLimit,
  };
}

const BULK_ARCHIVE_ELIGIBLE: Set<SomeDraftRow['workflowStatus']> = new Set(['draft', 'til_godkjenning']);

export function superficialDraftIdsToArchive(
  drafts: SomeDraftRow[],
  classifications: Map<string, SuperficialDraftClassification>,
): string[] {
  return drafts
    .filter(
      (d) =>
        BULK_ARCHIVE_ELIGIBLE.has(d.workflowStatus) &&
        classifications.get(d.id)?.superficial,
    )
    .map((d) => d.id);
}