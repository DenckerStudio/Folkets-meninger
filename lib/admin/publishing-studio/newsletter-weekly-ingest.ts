import { insertNewsletterHtmlBlock, renderNewsletterBlogItemBlock } from '@/lib/admin/publishing-studio/newsletter-draft-html';
import {
  extractStoredWeeklyBlogUrls,
  recordBlogItemUrlInWeeklySources,
  weeklyBlogUrlsIncludeItemUrl,
} from '@/lib/admin/publishing-studio/newsletter-blog-url-dedupe';
import {
  createSupabaseNewsletterDraftRepo,
  draftHasIngestedWeeklyContent,
  type NewsletterDraftRepo,
} from '@/lib/admin/publishing-studio/newsletter-draft-repo';
import { settleHoldingAfterWeeklyWrite } from '@/lib/admin/publishing-studio/newsletter-holding-settle';
import {
  dedupeRawNewsletterItems,
  mergeHoldingItemsRaw,
  mergeRawNewsletterItems,
} from '@/lib/admin/publishing-studio/newsletter-items-raw';
import type { NewsletterDraftRow } from '@/lib/admin/publishing-studio/service';
import { normalizeWeeklyNewsletterWeekFingerprint } from '@/lib/admin/publishing-studio/newsletter-week';

export function foldHoldingBlogItemsIntoWeeklyContent(input: {
  bodyHtml: string;
  weeklySources: unknown;
  itemsRaw: unknown;
  extraHoldingItemsRaw: unknown;
}): {
  bodyHtml: string;
  weeklySources: Record<string, unknown>;
  itemsRaw: unknown;
} {
  let blogUrls = extractStoredWeeklyBlogUrls(input.weeklySources);
  let weeklySources =
    input.weeklySources &&
    typeof input.weeklySources === 'object' &&
    !Array.isArray(input.weeklySources)
      ? { ...(input.weeklySources as Record<string, unknown>) }
      : ({} as Record<string, unknown>);

  let bodyHtml = input.bodyHtml;
  let itemsRaw: unknown = Array.isArray(input.itemsRaw) ? [...input.itemsRaw] : [];

  const holdingEntries = Array.isArray(input.extraHoldingItemsRaw)
    ? input.extraHoldingItemsRaw
    : [];

  for (const entry of holdingEntries) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as { id: string; title: string; url: string; kind: string; teaser?: string };
    if (row.kind !== 'blog') continue;
    if (weeklyBlogUrlsIncludeItemUrl(blogUrls, row)) continue;

    const merged = mergeRawNewsletterItems(itemsRaw, {
      id: row.id,
      kind: 'blog',
      title: row.title,
      url: row.url,
      teaser: row.teaser ?? null,
      eventDate: null,
    });
    itemsRaw = merged.items;
    if (!merged.added) continue;

    weeklySources = recordBlogItemUrlInWeeklySources(weeklySources, row.url);
    blogUrls = extractStoredWeeklyBlogUrls(weeklySources);

    const block = renderNewsletterBlogItemBlock({
      id: row.id,
      kind: 'blog',
      title: row.title,
      url: row.url,
      teaser: row.teaser ?? null,
      eventDate: null,
    });
    bodyHtml = insertNewsletterHtmlBlock(bodyHtml, block);
  }

  return {
    bodyHtml,
    weeklySources,
    itemsRaw: dedupeRawNewsletterItems(itemsRaw),
  };
}

export async function ingestWeeklyNewsletterFromOpsWithRepo(
  repo: NewsletterDraftRepo,
  input: {
    name: string;
    subject: string;
    preheader: string;
    bodyHtml: string;
    weeklySources: unknown;
    internalFactReceipt: Record<string, unknown>;
    weekKey: string;
  },
  hooks?: { onAfterWeeklySaved?: (weeklyDraftId: string) => void },
): Promise<
  | { status: 'created'; draft: NewsletterDraftRow; tableMissing: false }
  | { status: 'duplicate'; draft: NewsletterDraftRow; tableMissing: false }
  | { status: 'error'; draft: null; tableMissing: boolean; error: string }
> {
  const fingerprint = normalizeWeeklyNewsletterWeekFingerprint(input.weekKey);
  if (!fingerprint) {
    return { status: 'error', draft: null, tableMissing: false, error: 'week_key er tom.' };
  }

  const lookup = await repo.findActiveByFingerprint(fingerprint);
  if (lookup.tableMissing) {
    return {
      status: 'error',
      draft: null,
      tableMissing: true,
      error: lookup.error ?? 'Tabell mangler.',
    };
  }
  if (lookup.error) {
    return { status: 'error', draft: null, tableMissing: false, error: lookup.error };
  }

  if (lookup.row) {
    const existing = repo.parseRow(lookup.row);
    if (draftHasIngestedWeeklyContent(existing)) {
      return { status: 'duplicate', draft: existing, tableMissing: false };
    }
  }

  const snapshotsResult = await repo.listHoldingSnapshotsForIngest(input.weekKey);
  if (!snapshotsResult.ok) {
    return {
      status: 'error',
      draft: null,
      tableMissing: snapshotsResult.tableMissing,
      error: snapshotsResult.error,
    };
  }

  const snapshots = snapshotsResult.snapshots;
  const holdingItemsRaw = mergeHoldingItemsRaw(snapshots);

  const folded = foldHoldingBlogItemsIntoWeeklyContent({
    bodyHtml: input.bodyHtml,
    weeklySources: input.weeklySources ?? {},
    itemsRaw: [],
    extraHoldingItemsRaw: holdingItemsRaw,
  });

  const weeklyPayload = {
    draft_name: input.name.trim(),
    subject: input.subject.trim(),
    preheader: input.preheader.trim(),
    intro_text: input.preheader.trim(),
    body_html: folded.bodyHtml,
    weekly_sources: folded.weeklySources,
    items: folded.itemsRaw,
    internal_fact_receipt: input.internalFactReceipt,
  };

  let weeklyRow;
  if (lookup.row) {
    const existing = lookup.row;
    const updated = await repo.updateIfUnchanged({
      id: existing.id,
      expectedUpdatedAt: existing.updated_at,
      expectedWorkflowStatus: existing.workflow_status,
      patch: weeklyPayload,
      actorUserId: null,
    });
    if (!updated.ok) {
      if (updated.conflict) {
        const raced = await repo.findActiveByFingerprint(fingerprint);
        if (raced.row) {
          const racedDraft = repo.parseRow(raced.row);
          if (draftHasIngestedWeeklyContent(racedDraft)) {
            return { status: 'duplicate', draft: racedDraft, tableMissing: false };
          }
        }
      }
      return {
        status: 'error',
        draft: null,
        tableMissing: false,
        error: updated.error ?? 'Kunne ikke lagre ukentlig utkast.',
      };
    }
    weeklyRow = updated.row;
  } else {
    const inserted = await repo.insert({
      ...weeklyPayload,
      workflow_status: 'til_godkjenning',
      generation_fingerprint: fingerprint,
      scheduled_at: null,
      created_by: null,
      updated_by: null,
    });
    if (!inserted.ok) {
      if (inserted.conflict) {
        const raced = await repo.findActiveByFingerprint(fingerprint);
        if (raced.row) {
          const racedDraft = repo.parseRow(raced.row);
          if (draftHasIngestedWeeklyContent(racedDraft)) {
            return { status: 'duplicate', draft: racedDraft, tableMissing: false };
          }
        }
      }
      return {
        status: 'error',
        draft: null,
        tableMissing: inserted.tableMissing,
        error: inserted.error,
      };
    }
    weeklyRow = inserted.row;
  }

  const weeklyDraft = repo.parseRow(weeklyRow);
  hooks?.onAfterWeeklySaved?.(weeklyDraft.id);

  for (const snapshot of snapshots) {
    const settled = await settleHoldingAfterWeeklyWrite(repo, snapshot, weeklyDraft.id);
    if (!settled.ok) {
      return {
        status: 'error',
        draft: null,
        tableMissing: false,
        error: settled.error ?? 'Kunne ikke avgjøre holding etter ukentlig lagring.',
      };
    }
  }

  return { status: 'created', draft: weeklyDraft, tableMissing: false };
}

let defaultRepo: NewsletterDraftRepo | null = null;

export function bindNewsletterDraftRepoForTests(repo: NewsletterDraftRepo | null): void {
  defaultRepo = repo;
}

function getRepo(parseRow: (raw: Record<string, unknown>) => NewsletterDraftRow): NewsletterDraftRepo {
  if (defaultRepo) return defaultRepo;
  return createSupabaseNewsletterDraftRepo(parseRow);
}

export function createWeeklyIngestRunner(
  parseRow: (raw: Record<string, unknown>) => NewsletterDraftRow,
) {
  return (input: Parameters<typeof ingestWeeklyNewsletterFromOpsWithRepo>[1]) =>
    ingestWeeklyNewsletterFromOpsWithRepo(getRepo(parseRow), input);
}