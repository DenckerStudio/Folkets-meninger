import 'server-only';

import { listAutoArchiveCandidates, type AutoArchiveCandidateMeta } from '@/lib/admin/godkjenning/auto-archive';
import {
  archiveGodkjenningQueueItem,
  getGodkjenningQueueAutoArchiveDays,
  listArchivedGodkjenningQueueItems,
  loadActiveGodkjenningArchiveKeys,
} from '@/lib/admin/godkjenning/archive-service';
import {
  editorialQueueItemEligibleForArchiveView,
  editorialQueueItemNeedsOwnerApproval,
  filterEditorialQueueNeedingOwnerApproval,
} from '@/lib/admin/godkjenning/queue-approval';
import { partitionWeakEditorialQueueItems } from '@/lib/admin/godkjenning/weak-drafts';
import { autoArchiveReasonForDays } from '@/lib/admin/godkjenning/queue-settings';
import {
  mergeFilterAndSort,
  type EditorialQueueFilters,
} from '@/lib/admin/redaksjonspult/filter-queue';
import { fetchEditorialQueueItems } from '@/lib/admin/redaksjonspult/fetch-queue';
import type { EditorialQueueContentType, EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';
import { listSomeDraftsForAdmin, listNewsletterDraftsForAdmin } from '@/lib/admin/publishing-studio/service';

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
): Promise<Map<string, AutoArchiveCandidateMeta>> {
  const meta = new Map<string, AutoArchiveCandidateMeta>();
  for (const item of items) {
    meta.set(item.key, { queuedAt: item.updatedAt });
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
        queuedAt: draft.createdAt ?? draft.updatedAt,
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
        queuedAt: draft.createdAt ?? draft.updatedAt,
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
): Promise<{ archivedCount: number; archivedKeys: string[] }> {
  const archiveDays = await getGodkjenningQueueAutoArchiveDays();
  const metaByKey = await buildAutoArchiveMetaByKey(items);
  const candidates = listAutoArchiveCandidates(
    items
      .filter((item) => editorialQueueItemNeedsOwnerApproval(item))
      .map((item) => ({
        item,
        meta: metaByKey.get(item.key) ?? { queuedAt: item.updatedAt },
      })),
    { archiveDays },
  );

  if (candidates.length === 0) {
    return { archivedCount: 0, archivedKeys: [] };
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
  return { archivedCount: archivedKeys.length, archivedKeys };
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
      reviewHref: '',
      hint: row.archivedReason,
    }));
    const archiveItems = filtered.filter((item) => editorialQueueItemEligibleForArchiveView(item));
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
  const { strong, weak } = partitionWeakEditorialQueueItems(needingApproval);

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