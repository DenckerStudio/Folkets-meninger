import 'server-only';

import { listAutoArchiveCandidates, type AutoArchiveCandidateMeta } from '@/lib/admin/godkjenning/auto-archive';
import {
  archiveGodkjenningQueueItem,
  getGodkjenningQueueAutoArchiveDays,
  listArchivedGodkjenningQueueItems,
  loadActiveGodkjenningArchiveKeys,
  loadLastRestoredAtByItemKey,
} from '@/lib/admin/godkjenning/archive-service';
import {
  editorialQueueItemEligibleForArchiveView,
  editorialQueueItemNeedsOwnerApproval,
  filterEditorialQueueNeedingOwnerApproval,
} from '@/lib/admin/godkjenning/queue-approval';
import {
  buildSomeDraftWeakClassifications,
  partitionWeakEditorialQueueItems,
} from '@/lib/admin/godkjenning/weak-drafts';
import { godkjenningHref } from '@/lib/admin/hub-routes';
import { autoArchiveReasonForDays } from '@/lib/admin/godkjenning/queue-settings';
import {
  mergeFilterAndSort,
  type EditorialQueueFilters,
} from '@/lib/admin/redaksjonspult/filter-queue';
import { fetchEditorialQueueItems } from '@/lib/admin/redaksjonspult/fetch-queue';
import type { EditorialQueueContentType, EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';
import { listSomeDraftsForAdmin, listNewsletterDraftsForAdmin } from '@/lib/admin/publishing-studio/service';
import { publishingSomeDraftInGodkjenningQueue } from '@/lib/admin/publishing-studio/workflow-patch';

export type GodkjenningQueueView = 'pending' | 'archive';

export type GodkjenningQueueLoadResult = {
  items: EditorialQueueItem[];
  weakItems: EditorialQueueItem[];
  autoArchivedCount: number;
  autoArchivedKeys: string[];
  cmsConfigured: boolean;
  editEnabled: boolean;
};

function filterOutArchivedKeys(
  items: EditorialQueueItem[],
  archivedKeys: Set<string>,
): EditorialQueueItem[] {
  if (archivedKeys.size === 0) return items;
  return items.filter((item) => !archivedKeys.has(item.key));
}

async function buildAutoArchiveMetaByKey(
  items: EditorialQueueItem[],
  restoredAtByKey: Map<string, string>,
): Promise<Map<string, AutoArchiveCandidateMeta>> {
  const meta = new Map<string, AutoArchiveCandidateMeta>();
  for (const item of items) {
    meta.set(item.key, {
      updatedAt: item.updatedAt,
      lastRestoredAt: restoredAtByKey.get(item.key) ?? null,
    });
  }

  const [someList, newsletterList] = await Promise.all([
    listSomeDraftsForAdmin().catch(() => ({ drafts: [], tableMissing: true })),
    listNewsletterDraftsForAdmin().catch(() => ({ drafts: [], tableMissing: true })),
  ]);

  if (!someList.tableMissing) {
    for (const draft of someList.drafts) {
      const key = `some-utkast:${draft.id}`;
      if (!meta.has(key)) continue;
      meta.set(key, {
        createdAt: draft.createdAt,
        updatedAt: draft.updatedAt,
        lastRestoredAt: restoredAtByKey.get(key) ?? null,
        workflowStatus: draft.workflowStatus,
        autoSourceKind: draft.autoSourceKind,
        generationFingerprint: draft.generationFingerprint,
        scheduledAt: draft.scheduledAt,
      });
    }
  }

  if (!newsletterList.tableMissing) {
    for (const draft of newsletterList.drafts) {
      const key = `nyhetsbrev-utkast:${draft.id}`;
      if (!meta.has(key)) continue;
      meta.set(key, {
        createdAt: draft.createdAt,
        updatedAt: draft.updatedAt,
        lastRestoredAt: restoredAtByKey.get(key) ?? null,
        workflowStatus: draft.workflowStatus,
        generationFingerprint: draft.generationFingerprint,
        scheduledAt: draft.scheduledAt,
      });
    }
  }

  return meta;
}

export async function runLazyGodkjenningAutoArchive(
  items: EditorialQueueItem[],
): Promise<{ archivedCount: number; archivedKeys: string[]; archiveDays: number }> {
  const archiveDays = await getGodkjenningQueueAutoArchiveDays();
  const [activeArchiveKeys, restoredAtByKey] = await Promise.all([
    loadActiveGodkjenningArchiveKeys(),
    loadLastRestoredAtByItemKey(),
  ]);
  const metaByKey = await buildAutoArchiveMetaByKey(items, restoredAtByKey);
  const candidates = listAutoArchiveCandidates(
    items
      .filter((item) => editorialQueueItemNeedsOwnerApproval(item))
      .map((item) => ({
        item,
        meta: metaByKey.get(item.key) ?? {
          updatedAt: item.updatedAt,
          lastRestoredAt: restoredAtByKey.get(item.key) ?? null,
        },
      })),
    { archiveDays, activeArchiveKeys },
  );

  if (candidates.length === 0) {
    return { archivedCount: 0, archivedKeys: [], archiveDays };
  }

  const reason = autoArchiveReasonForDays(archiveDays);
  const archivedKeys: string[] = [];
  for (const item of candidates) {
    const result = await archiveGodkjenningQueueItem({
      itemKey: item.key,
      reason,
      autoArchived: true,
      titleSnapshot: item.title,
    });
    if (result.ok) archivedKeys.push(item.key);
  }
  return { archivedCount: archivedKeys.length, archivedKeys, archiveDays };
}

export async function loadGodkjenningQueueResponse(input: {
  filters: EditorialQueueFilters;
  view: GodkjenningQueueView;
  includeExpiredBlog?: boolean;
  runAutoArchive?: boolean;
}): Promise<GodkjenningQueueLoadResult> {
  const rawItems = await fetchEditorialQueueItems({
    includeExpiredBlog: input.includeExpiredBlog ?? false,
    includeAvvistBlog: input.view === 'archive',
    approvalQueueOnly: input.view === 'pending',
  });

  let autoArchivedCount = 0;
  let autoArchivedKeys: string[] = [];
  if (input.view === 'pending' && input.runAutoArchive !== false) {
    const auto = await runLazyGodkjenningAutoArchive(rawItems);
    autoArchivedCount = auto.archivedCount;
    autoArchivedKeys = auto.archivedKeys;
  }

  const archivedKeys = await loadActiveGodkjenningArchiveKeys();
  const withoutArchived = filterOutArchivedKeys(rawItems, archivedKeys);
  const filtered = mergeFilterAndSort(withoutArchived, input.filters);

  if (input.view === 'archive') {
    const archiveRows = await listArchivedGodkjenningQueueItems(120);
    const tableKeys = new Set(archiveRows.map((row) => row.itemKey));
    const fromTable: EditorialQueueItem[] = archiveRows.map((row) => ({
      key: row.itemKey,
      contentType: row.contentType as EditorialQueueContentType,
      contentId: row.contentId,
      title: row.titleSnapshot?.trim() || row.contentId,
      ingress: row.archivedReason,
      status: 'avvist',
      statusLabel: row.autoArchived ? 'Auto-arkivert' : 'Arkivert',
      updatedAt: row.archivedAt,
      calendarAt: row.archivedAt,
      sourceCount: 0,
      factReceiptReadiness: 'mangler',
      priority: 0,
      reviewHref: godkjenningHref('alle', { item: row.itemKey }),
      hint: row.archivedReason,
      canRestoreFromQueueArchive: true,
    }));
    const archiveItems = filtered
      .filter((item) => editorialQueueItemEligibleForArchiveView(item))
      .filter((item) => !tableKeys.has(item.key))
      .map((item) => ({ ...item, canRestoreFromQueueArchive: false }));
    return {
      items: [...fromTable, ...archiveItems],
      weakItems: [],
      autoArchivedCount,
      autoArchivedKeys,
      cmsConfigured: false,
      editEnabled: false,
    };
  }

  const needingApproval = filterEditorialQueueNeedingOwnerApproval(filtered);
  const someStudio = await listSomeDraftsForAdmin().catch(() => ({
    drafts: [],
    tableMissing: true,
  }));
  const someWeakByContentId = someStudio.tableMissing
    ? new Map()
    : buildSomeDraftWeakClassifications(
        someStudio.drafts
          .filter((draft) => publishingSomeDraftInGodkjenningQueue(draft))
          .map((draft) => ({
            id: draft.id,
            bodyText: draft.bodyText,
            channel: draft.channel,
            relatedId: draft.relatedId,
            qualityGate: draft.qualityGate,
          })),
      );
  const { strong, weak } = partitionWeakEditorialQueueItems(needingApproval, {
    someWeakByContentId,
  });

  return {
    items: strong,
    weakItems: weak,
    autoArchivedCount,
    autoArchivedKeys,
    cmsConfigured: false,
    editEnabled: false,
  };
}

export async function manualArchiveWeakGodkjenningItems(
  itemKeys: string[],
): Promise<{ archivedCount: number }> {
  const reason = 'svakt utkast (bulk)';
  let archivedCount = 0;
  for (const itemKey of itemKeys) {
    const result = await archiveGodkjenningQueueItem({
      itemKey,
      reason,
      autoArchived: false,
    });
    if (result.ok) archivedCount += 1;
  }
  return { archivedCount };
}

export function autoArchiveBannerText(count: number, archiveDays: number): string {
  const suffix = autoArchiveReasonForDays(archiveDays).replace(/^auto-/, '');
  return `${count} utkast ble arkivert automatisk – ${suffix}`;
}