import {
  createListmonkNewsletterDraftCampaign,
  setListmonkCampaignScheduled,
  stopListmonkNewsletterCampaign,
  updateListmonkCampaignContent,
} from '@/lib/admin/nyhetsbrev/listmonk-campaign';
import { resolveListmonkNewsletterListConfig } from '@/lib/admin/nyhetsbrev/listmonk-config';

export type ListmonkScheduleResult =
  | { ok: true; campaignId: number; scheduledAtIso: string }
  | { ok: false; error: string; status: number };

export type ListmonkPersistCampaignRef = (campaignId: number) => Promise<boolean>;
export type ListmonkApprovalClaimActive = () => Promise<boolean>;

export async function ensureListmonkApprovalStillActive(
  isApprovalClaimActive: ListmonkApprovalClaimActive,
  campaignId: number,
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const active = await isApprovalClaimActive();
  if (active) {
    return { ok: true };
  }
  const stopped = await stopListmonkNewsletterCampaign(campaignId);
  if (!stopped.ok) {
    return {
      ok: false,
      error: `Godkjenningen ble avbrutt, men Listmonk-kampanje ${campaignId} må stoppes manuelt: ${stopped.error}`,
      status: 409,
    };
  }
  return {
    ok: false,
    error: 'Utkastet er ikke lenger under godkjenning (avvist eller endret).',
    status: 409,
  };
}

export async function createOrScheduleListmonkNewsletter(input: {
  existingCampaignRef: string | null;
  name: string;
  subject: string;
  bodyHtml: string;
  scheduledAtIso: string;
  persistCampaignRef: ListmonkPersistCampaignRef;
  isApprovalClaimActive: ListmonkApprovalClaimActive;
}): Promise<ListmonkScheduleResult> {
  const config = resolveListmonkNewsletterListConfig();
  if (!config.ok) {
    return { ok: false, error: config.error, status: config.status };
  }

  let campaignId: number | null = null;
  const trimmedRef = input.existingCampaignRef?.trim();
  if (trimmedRef) {
    const parsed = Number.parseInt(trimmedRef, 10);
    if (Number.isFinite(parsed) && parsed > 0) campaignId = parsed;
  }

  if (campaignId == null) {
    const created = await createListmonkNewsletterDraftCampaign({
      name: input.name,
      subject: input.subject,
      bodyHtml: input.bodyHtml,
    });
    if (!created.ok) {
      return { ok: false, error: created.error, status: created.status };
    }
    campaignId = created.campaignId;

    const activeBeforePersist = await ensureListmonkApprovalStillActive(
      input.isApprovalClaimActive,
      campaignId,
    );
    if (!activeBeforePersist.ok) {
      return activeBeforePersist;
    }

    const stored = await input.persistCampaignRef(campaignId);
    if (!stored) {
      await stopListmonkNewsletterCampaign(campaignId);
      return {
        ok: false,
        error:
          'Listmonk-kampanje ble opprettet, men utkastet er ikke lenger under godkjenning — referanse ble ikke lagret.',
        status: 409,
      };
    }
  }

  const activeBeforeUpdate = await ensureListmonkApprovalStillActive(
    input.isApprovalClaimActive,
    campaignId,
  );
  if (!activeBeforeUpdate.ok) {
    return activeBeforeUpdate;
  }

  const updated = await updateListmonkCampaignContent({
    campaignId,
    name: input.name,
    subject: input.subject,
    bodyHtml: input.bodyHtml,
    sendAtIso: input.scheduledAtIso,
  });
  if (!updated.ok) {
    return { ok: false, error: updated.error, status: updated.status };
  }

  const activeBeforeSchedule = await ensureListmonkApprovalStillActive(
    input.isApprovalClaimActive,
    campaignId,
  );
  if (!activeBeforeSchedule.ok) {
    return activeBeforeSchedule;
  }

  const scheduled = await setListmonkCampaignScheduled(campaignId);
  if (!scheduled.ok) {
    return { ok: false, error: scheduled.error, status: scheduled.status };
  }

  const activeAfterSchedule = await ensureListmonkApprovalStillActive(
    input.isApprovalClaimActive,
    campaignId,
  );
  if (!activeAfterSchedule.ok) {
    return activeAfterSchedule;
  }

  return { ok: true, campaignId, scheduledAtIso: input.scheduledAtIso };
}

export { stopListmonkNewsletterCampaign as cancelListmonkCampaign } from '@/lib/admin/nyhetsbrev/listmonk-campaign';