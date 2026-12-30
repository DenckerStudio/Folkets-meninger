import {
  resolveListmonkApiBase,
  resolveListmonkAuthHeader,
} from '@/lib/admin/redaksjonell-kalender/channel-env';
import { createListmonkDraftCampaign } from '@/lib/admin/publishing-studio/weekly-newsletter/listmonk-client';

export type ListmonkScheduleResult =
  | { ok: true; campaignId: number; scheduledAtIso: string }
  | { ok: false; error: string; status: number };

export async function createOrScheduleListmonkNewsletter(input: {
  existingCampaignRef: string | null;
  name: string;
  subject: string;
  bodyHtml: string;
  scheduledAtIso: string;
}): Promise<ListmonkScheduleResult> {
  const base = resolveListmonkApiBase();
  const auth = resolveListmonkAuthHeader();
  if (!base || !auth) {
    return { ok: false, error: 'Listmonk API er ikke konfigurert.', status: 503 };
  }

  let campaignId: number | null = null;
  const trimmedRef = input.existingCampaignRef?.trim();
  if (trimmedRef) {
    const parsed = Number.parseInt(trimmedRef, 10);
    if (Number.isFinite(parsed) && parsed > 0) campaignId = parsed;
  }

  if (campaignId == null) {
    const created = await createListmonkDraftCampaign({
      name: input.name,
      subject: input.subject,
      body: input.bodyHtml,
    });
    if (!created.ok) {
      return { ok: false, error: created.error, status: created.status };
    }
    campaignId = created.campaignId;
  }

  const url = `${base.replace(/\/+$/, '')}/api/campaigns/${campaignId}`;
  const payload = {
    send_at: input.scheduledAtIso,
    status: 'scheduled',
    subject: input.subject.slice(0, 240),
    body: input.bodyHtml,
  };

  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: auth,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    return {
      ok: false,
      error: `Listmonk avviste planlegging (HTTP ${res.status}).`,
      status: res.status,
    };
  }

  const json = (await res.json().catch(() => null)) as { data?: { status?: string } } | null;
  const status = json?.data?.status?.toLowerCase() ?? 'scheduled';
  if (status !== 'scheduled' && status !== 'draft') {
    return {
      ok: false,
      error: `Listmonk returnerte uventet status «${status}».`,
      status: 409,
    };
  }

  return { ok: true, campaignId, scheduledAtIso: input.scheduledAtIso };
}