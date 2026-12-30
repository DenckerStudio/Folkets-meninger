import {
  cancelListmonkCampaign,
  createListmonkNewsletterDraftCampaign,
  setListmonkCampaignScheduled,
  updateListmonkCampaignContent,
} from '@/lib/admin/nyhetsbrev/listmonk-campaign';
import { resolveListmonkNewsletterListConfig } from '@/lib/admin/nyhetsbrev/listmonk-config';

export type ListmonkScheduleResult =
  | { ok: true; campaignId: number; scheduledAtIso: string }
  | { ok: false; error: string; status: number };

export type ListmonkPersistCampaignRef = (campaignId: number) => Promise<boolean>;

export async function createOrScheduleListmonkNewsletter(input: {
  existingCampaignRef: string | null;
  name: string;
  subject: string;
  bodyHtml: string;
  scheduledAtIso: string;
  persistCampaignRef: ListmonkPersistCampaignRef;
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
    const stored = await input.persistCampaignRef(campaignId);
    if (!stored) {
      return {
        ok: false,
        error: 'Listmonk-kampanje ble opprettet, men lokal referanse kunne ikke lagres.',
        status: 502,
      };
    }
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

  const scheduled = await setListmonkCampaignScheduled(campaignId);
  if (!scheduled.ok) {
    return { ok: false, error: scheduled.error, status: scheduled.status };
  }

  return { ok: true, campaignId, scheduledAtIso: input.scheduledAtIso };
}

export { cancelListmonkCampaign };