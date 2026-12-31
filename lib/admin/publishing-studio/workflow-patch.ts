import type { PublishingWorkflowStatus } from '@/lib/admin/publishing-studio/draft-state';

export const PUBLISHING_WORKFLOW_STATUSES_CLIENT = [
  'draft',
  'til_godkjenning',
  'scheduled',
  'avvist',
] as const;

export type PublishingWorkflowStatusClient = (typeof PUBLISHING_WORKFLOW_STATUSES_CLIENT)[number];

const SOME_CONTENT_KEYS = [
  'channel',
  'body_text',
  'link_url',
  'hashtags',
  'related_kind',
  'related_id',
  'related_title',
  'thread_parts',
] as const;

const NEWSLETTER_CONTENT_KEYS = [
  'subject',
  'preheader',
  'intro_text',
  'items',
  'body_html',
  'weekly_sources',
] as const;

export function somePatchTouchesContent(patch: Record<string, unknown>): boolean {
  return SOME_CONTENT_KEYS.some((key) => patch[key] !== undefined);
}

export function newsletterPatchTouchesContent(patch: Record<string, unknown>): boolean {
  return NEWSLETTER_CONTENT_KEYS.some((key) => patch[key] !== undefined);
}

export function patchOnlySchedules(patch: Record<string, unknown>): boolean {
  const keys = Object.keys(patch).filter((key) => patch[key] !== undefined);
  return keys.length > 0 && keys.every((key) => key === 'scheduled_at');
}

/** Postiz-synk kan oppdatere kortlenke og referanse uten å nullstille godkjenning. */
export function somePostizInternalSyncPatch(patch: Record<string, unknown>): boolean {
  const keys = Object.keys(patch).filter((key) => patch[key] !== undefined);
  if (keys.length === 0) return false;
  return keys.every((key) => key === 'postiz_draft_ref' || key === 'link_url');
}

function preservesApprovalWhenScheduling(existing: PublishingWorkflowStatus): boolean {
  return existing === 'godkjent' || existing === 'til_godkjenning';
}

export type WorkflowPatchResult =
  | { ok: true; workflowStatus: PublishingWorkflowStatus }
  | { ok: false; error: string };

/** Validerer og beregner ny workflow_status etter PATCH (unntatt godkjenning i kø). */
export function resolvePublishingWorkflowPatch(input: {
  existing: PublishingWorkflowStatus;
  patch: Record<string, unknown>;
  touchesContent: boolean;
  /** Kun server etter Postiz-synk — aldri fra klient-API. */
  allowPostizInternalSync?: boolean;
  /** SoMe/nyhetsbrev med innhold som fortsatt skal i godkjenningskø ved planlegging. */
  pendingStudioApproval?: boolean;
}): WorkflowPatchResult {
  if (input.existing === 'avvist' && input.patch.scheduled_at !== undefined) {
    return {
      ok: false,
      error: 'Avviste utkast kan ikke få ny planlagt dato. Opprett et nytt utkast ved behov.',
    };
  }

  const requested =
    input.patch.workflow_status !== undefined
      ? String(input.patch.workflow_status)
      : undefined;

  if (requested === 'godkjent') {
    if (input.existing !== 'til_godkjenning') {
      return {
        ok: false,
        error: 'Utkastet må ligge i utkastkøen (til godkjenning) før det kan godkjennes.',
      };
    }
    const extraKeys = Object.keys(input.patch).filter(
      (key) => key !== 'workflow_status' && input.patch[key] !== undefined,
    );
    if (extraKeys.length > 0) {
      return {
        ok: false,
        error: 'Godkjenning kan ikke kombineres med endringer av innhold i samme kall.',
      };
    }
    return { ok: true, workflowStatus: 'godkjent' };
  }

  if (requested === 'avvist') {
    if (input.existing === 'godkjent') {
      return { ok: false, error: 'Godkjente utkast avvises ikke her — rediger innholdet for ny runde.' };
    }
    return { ok: true, workflowStatus: 'avvist' };
  }

  if (requested === 'til_godkjenning') {
    if (input.existing === 'godkjent') {
      return {
        ok: false,
        error: 'Godkjente utkast kan ikke sendes til køen på nytt uten å redigere innholdet først.',
      };
    }
    return { ok: true, workflowStatus: 'til_godkjenning' };
  }

  if (requested === 'scheduled') {
    if (preservesApprovalWhenScheduling(input.existing)) {
      return { ok: true, workflowStatus: input.existing };
    }
    return { ok: true, workflowStatus: 'scheduled' };
  }

  if (requested === 'draft') {
    return { ok: true, workflowStatus: 'draft' };
  }

  if (
    input.allowPostizInternalSync &&
    somePostizInternalSyncPatch(input.patch) &&
    input.existing === 'godkjent' &&
    !input.patch.workflow_status
  ) {
    return { ok: true, workflowStatus: 'godkjent' };
  }

  if (input.touchesContent && input.existing === 'godkjent') {
    return { ok: true, workflowStatus: 'draft' };
  }

  if (patchOnlySchedules(input.patch) && preservesApprovalWhenScheduling(input.existing)) {
    return { ok: true, workflowStatus: input.existing };
  }

  if (input.patch.scheduled_at !== undefined) {
    const scheduledAt =
      typeof input.patch.scheduled_at === 'string' ? input.patch.scheduled_at.trim() : '';
    if (scheduledAt) {
      if (preservesApprovalWhenScheduling(input.existing)) {
        return { ok: true, workflowStatus: input.existing };
      }
      if (input.pendingStudioApproval && input.existing !== 'avvist' && input.existing !== 'godkjent') {
        return { ok: true, workflowStatus: 'til_godkjenning' };
      }
      return { ok: true, workflowStatus: 'scheduled' };
    }
    if (input.existing === 'scheduled') {
      return { ok: true, workflowStatus: 'draft' };
    }
  }

  return { ok: true, workflowStatus: input.existing };
}

function publishingSomeDraftAwaitingApprovalContent(draft: {
  autoSourceKind: string | null;
  generationFingerprint: string | null;
}): boolean {
  return Boolean(draft.autoSourceKind?.trim() || draft.generationFingerprint?.trim());
}

function publishingNewsletterDraftAwaitingApprovalContent(draft: {
  bodyHtml: string;
  weeklySources: unknown;
}): boolean {
  const hasWeeklyBody = draft.bodyHtml.trim().length > 0;
  const hasWeeklySources =
    draft.weeklySources !== null &&
    typeof draft.weeklySources === 'object' &&
    !Array.isArray(draft.weeklySources) &&
    Object.keys(draft.weeklySources as Record<string, unknown>).length > 0;
  return hasWeeklyBody || hasWeeklySources;
}

export function publishingSomeDraftQueuedForApproval(draft: {
  workflowStatus: PublishingWorkflowStatus;
  autoSourceKind: string | null;
  generationFingerprint: string | null;
  postizDraftRef?: string | null;
}): boolean {
  if (draft.postizDraftRef?.trim()) return false;
  if (draft.workflowStatus === 'godkjent' || draft.workflowStatus === 'avvist') return false;
  if (draft.workflowStatus === 'til_godkjenning') return true;
  if (!publishingSomeDraftAwaitingApprovalContent(draft)) return false;
  return draft.workflowStatus === 'draft' || draft.workflowStatus === 'scheduled';
}

export function publishingNewsletterDraftQueuedForApproval(draft: {
  workflowStatus: PublishingWorkflowStatus;
  bodyHtml: string;
  weeklySources: unknown;
  listmonkCampaignRef?: string | null;
}): boolean {
  if (draft.listmonkCampaignRef?.trim()) return false;
  if (draft.workflowStatus === 'godkjent' || draft.workflowStatus === 'avvist') return false;
  if (draft.workflowStatus === 'til_godkjenning') return true;
  if (!publishingNewsletterDraftAwaitingApprovalContent(draft)) return false;
  return draft.workflowStatus === 'draft' || draft.workflowStatus === 'scheduled';
}

export function publishingSomeDraftPendingStudioApproval(draft: {
  workflowStatus: PublishingWorkflowStatus;
  autoSourceKind: string | null;
  generationFingerprint: string | null;
  postizDraftRef?: string | null;
}): boolean {
  return publishingSomeDraftQueuedForApproval(draft);
}

/** Kun etter «Send til utkastkø» — ikke lokale utkast eller planlagte sendinger. */
export function publishingSomeDraftInGodkjenningQueue(draft: {
  workflowStatus: PublishingWorkflowStatus;
  postizDraftRef?: string | null;
}): boolean {
  if (draft.postizDraftRef?.trim()) return false;
  return draft.workflowStatus === 'til_godkjenning';
}

export function publishingNewsletterDraftInGodkjenningQueue(draft: {
  workflowStatus: PublishingWorkflowStatus;
  listmonkCampaignRef?: string | null;
}): boolean {
  if (draft.listmonkCampaignRef?.trim()) return false;
  return draft.workflowStatus === 'til_godkjenning';
}

export function publishingNewsletterDraftPendingStudioApproval(draft: {
  workflowStatus: PublishingWorkflowStatus;
  bodyHtml: string;
  weeklySources: unknown;
  listmonkCampaignRef?: string | null;
}): boolean {
  return publishingNewsletterDraftQueuedForApproval(draft);
}