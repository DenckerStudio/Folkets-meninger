import { fetchJsonWithTimeout } from '@/lib/admin/redaksjonell-kalender/http';
import { createListmonkDraftCampaign } from '@/lib/admin/publishing-studio/weekly-newsletter/listmonk-client';
import {
  LISTMONK_NEWSLETTER_TEMPLATE_ID,
  listmonkApiBaseOrThrow,
  listmonkApiHeaders,
  resolveListmonkNewsletterListConfig,
} from '@/lib/admin/nyhetsbrev/listmonk-config';
import {
  listmonkAllowsDirectStatusTransition,
  normalizeListmonkCampaignStatus,
  planListmonkStopStatusSteps,
} from '@/lib/admin/nyhetsbrev/listmonk-status';

export type ListmonkCampaignRecord = {
  id: number;
  status?: string;
};

type CampaignResponse = { data?: ListmonkCampaignRecord };

export async function fetchListmonkCampaign(campaignId: number): Promise<ListmonkCampaignRecord | null> {
  const { base, auth } = listmonkApiBaseOrThrow();
  const url = `${base}/api/campaigns/${campaignId}`;
  const json = await fetchJsonWithTimeout<CampaignResponse>(url, {
    headers: listmonkApiHeaders(auth),
  });
  const data = json.data;
  if (!data || typeof data.id !== 'number') return null;
  return data;
}

export async function createListmonkNewsletterDraftCampaign(input: {
  name: string;
  subject: string;
  bodyHtml: string;
}): Promise<
  | { ok: true; campaignId: number }
  | { ok: false; error: string; status: number }
> {
  return createListmonkDraftCampaign({
    name: input.name,
    subject: input.subject,
    body: input.bodyHtml,
  });
}

export function buildListmonkCampaignUpdatePayload(
  input: { name: string; subject: string; bodyHtml: string; sendAtIso: string },
  config: { listIds: number[]; fromEmail: string },
) {
  return {
    name: input.name.slice(0, 200),
    subject: input.subject.slice(0, 240),
    lists: config.listIds,
    type: 'regular' as const,
    content_type: 'html' as const,
    template_id: LISTMONK_NEWSLETTER_TEMPLATE_ID,
    body: input.bodyHtml,
    from_email: config.fromEmail,
    send_at: input.sendAtIso,
  };
}

export async function updateListmonkCampaignContent(input: {
  campaignId: number;
  name: string;
  subject: string;
  bodyHtml: string;
  sendAtIso: string;
}): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const config = resolveListmonkNewsletterListConfig();
  if (!config.ok) {
    return { ok: false, error: config.error, status: config.status };
  }

  const { base, auth } = listmonkApiBaseOrThrow();
  const existing = await fetchListmonkCampaign(input.campaignId);
  if (!existing) {
    return { ok: false, error: 'Fant ikke Listmonk-kampanje.', status: 404 };
  }

  const payload = buildListmonkCampaignUpdatePayload(input, config);

  const url = `${base}/api/campaigns/${input.campaignId}`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: listmonkApiHeaders(auth),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    return {
      ok: false,
      error: `Listmonk avviste kampanjeoppdatering (HTTP ${res.status}).`,
      status: res.status,
    };
  }

  return { ok: true };
}

export async function setListmonkCampaignScheduled(
  campaignId: number,
): Promise<{ ok: true; status: 'scheduled' } | { ok: false; error: string; status: number }> {
  const { base, auth } = listmonkApiBaseOrThrow();
  const url = `${base}/api/campaigns/${campaignId}/status`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: listmonkApiHeaders(auth),
    body: JSON.stringify({ status: 'scheduled' }),
  });

  if (!res.ok) {
    return {
      ok: false,
      error: `Listmonk avviste planlagt status (HTTP ${res.status}).`,
      status: res.status,
    };
  }

  const json = (await res.json().catch(() => null)) as CampaignResponse | null;
  const status = json?.data?.status?.toLowerCase() ?? '';
  if (status !== 'scheduled') {
    return {
      ok: false,
      error: `Listmonk returnerte uventet status «${status || 'ukjent'}».`,
      status: 409,
    };
  }

  return { ok: true, status: 'scheduled' };
}

export async function putListmonkCampaignStatus(
  campaignId: number,
  status: string,
): Promise<{ ok: true; status: string } | { ok: false; error: string; status: number }> {
  const { base, auth } = listmonkApiBaseOrThrow();
  const url = `${base}/api/campaigns/${campaignId}/status`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: listmonkApiHeaders(auth),
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    return {
      ok: false,
      error: `Listmonk avviste status «${status}» (HTTP ${res.status}).`,
      status: res.status,
    };
  }
  const json = (await res.json().catch(() => null)) as CampaignResponse | null;
  const next = normalizeListmonkCampaignStatus(json?.data?.status) || status;
  return { ok: true, status: next };
}

/** Stopp kampanje i tråd med Listmonk v6.2 (scheduled → draft, running/paused → cancelled). */
export async function stopListmonkNewsletterCampaign(
  campaignId: number,
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const existing = await fetchListmonkCampaign(campaignId);
  if (!existing) {
    return { ok: false, error: 'Fant ikke Listmonk-kampanje å stoppe.', status: 404 };
  }
  let currentStatus = existing.status;
  const steps = planListmonkStopStatusSteps(currentStatus);
  for (const step of steps) {
    if (!listmonkAllowsDirectStatusTransition(currentStatus, step)) {
      return {
        ok: false,
        error: `Listmonk tillater ikke overgang ${normalizeListmonkCampaignStatus(currentStatus) || 'ukjent'} → ${step}.`,
        status: 400,
      };
    }
    const result = await putListmonkCampaignStatus(campaignId, step);
    if (!result.ok) {
      return result;
    }
    currentStatus = result.status;
  }
  return { ok: true };
}

export async function cancelListmonkCampaign(
  campaignId: number,
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  return stopListmonkNewsletterCampaign(campaignId);
}