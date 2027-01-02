import 'server-only';

import { listAutoArchiveCandidates, type AutoArchiveCandidateMeta } from '@/lib/admin/godkjenning/auto-archive';
import {
  archiveBatch,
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
import { fetchEditorialQueueItems, type EditorialQueueReadIssue } from '@/lib/admin/redaksjonspult/fetch-queue';
import {isBlogOnlyQueue,resolveBlogQueueReadState,type BlogQueueReadState} from './blog-queue-read-state';
import { archiveVersion, type EditorialQueueContentType, type EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';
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
  blogReadState?: BlogQueueReadState;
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
    if (item.contentType === 'some-utkast' || item.contentType === 'nyhetsbrev-utkast') continue;
    meta.set(item.key, {
      updatedAt: item.updatedAt,
      lastRestoredAt: restoredAtByKey.get(item.key) ?? null,
    });
  }

  const [someList, newsletterList] = await Promise.all([
    listSomeDraftsForAdmin().catch(() => ({ drafts: [], tableMissing: true })),
    listNewsletterDraftsForAdmin().catch(() => ({ drafts: [], tableMissing: true })),
  ]);

  const keys = new Set(items.map((item) => item.key));
  if (!someList.tableMissing) {
    for (const draft of someList.drafts) {
      const key = `some-utkast:${draft.id}`;
      if (!keys.has(key)) continue;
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
      if (!keys.has(key)) continue;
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

  if (meta.size !== keys.size) throw new Error('Ufullstendige arkivdata');
  return meta;
}

export async function runLazyGodkjenningAutoArchive(
  items: EditorialQueueItem[],
) {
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

  const reason = autoArchiveReasonForDays(archiveDays);
  const result = await archiveBatch(candidates.map((item) => ({
    itemKey: item.key,
    expectedAt: archiveVersion(item),
    lastRestoredAt: restoredAtByKey.get(item.key),
    reason,
    autoArchived: true,
    titleSnapshot: item.title,
  })));
  return { ...result, archiveDays };
}

export async function loadGodkjenningQueueResponse(input: {
  filters: EditorialQueueFilters;
  view: GodkjenningQueueView;
  includeExpiredBlog?: boolean;
}): Promise<GodkjenningQueueLoadResult> {
  const blogOnly=isBlogOnlyQueue(input.filters.types);
  const issues:EditorialQueueReadIssue[]=[];
  const rawItems = await fetchEditorialQueueItems({
    includeExpiredBlog: input.view === 'archive' || Boolean(input.includeExpiredBlog),
    includeAvvistBlog: input.view === 'archive',
    approvalQueueOnly: input.view === 'pending',
    ...(blogOnly ? {onReadIssue:(issue:EditorialQueueReadIssue)=>{issues.push(issue);}} : {}),
  });
  const blogReadState=blogOnly?resolveBlogQueueReadState(issues,input.filters.types!):undefined;

  const autoArchivedCount = 0;
  const autoArchivedKeys: string[] = [];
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
      items: mergeFilterAndSort([...fromTable, ...archiveItems], input.filters),
      weakItems: [],
      autoArchivedCount,
      autoArchivedKeys,
      cmsConfigured: false,
      editEnabled: false,
      ...(blogReadState?{blogReadState}:{}),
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
    ...(blogReadState?{blogReadState}:{}),
  };
}

export function autoArchiveBannerText(count: number, archiveDays: number): string {
  const suffix = autoArchiveReasonForDays(archiveDays).replace(/^auto-/, '');
  return `${count} utkast ble arkivert automatisk – ${suffix}`;
}