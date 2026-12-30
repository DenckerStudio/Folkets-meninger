import {
  resolveListmonkApiBase,
  resolveListmonkAuthHeader,
} from '@/lib/admin/redaksjonell-kalender/channel-env';
import {
  LISTMONK_NEWSLETTER_TEMPLATE_ID,
  resolveListmonkNewsletterListConfig,
} from '@/lib/admin/nyhetsbrev/listmonk-config';

export type ListmonkDraftCreateInput = {
  name: string;
  subject: string;
  body: string;
};

export type ListmonkDraftCreateResult =
  | { ok: true; campaignId: number; status: 'draft' }
  | { ok: false; error: string; status: number };

type ListmonkCampaignCreateResponse = {
  data?: {
    id?: number;
    status?: string;
  };
};

/** Oppretter kun kampanje med status draft — aldri send. */
export async function createListmonkDraftCampaign(
  input: ListmonkDraftCreateInput,
): Promise<ListmonkDraftCreateResult> {
  const base = resolveListmonkApiBase();
  const auth = resolveListmonkAuthHeader();
  if (!base || !auth) {
    return { ok: false, error: 'Listmonk API er ikke konfigurert.', status: 503 };
  }

  const listConfig = resolveListmonkNewsletterListConfig();
  if (!listConfig.ok) {
    return { ok: false, error: listConfig.error, status: listConfig.status };
  }

  const payload = {
    name: input.name.slice(0, 200),
    subject: input.subject.slice(0, 240),
    lists: listConfig.listIds,
    type: 'regular',
    content_type: 'html',
    template_id: LISTMONK_NEWSLETTER_TEMPLATE_ID,
    body: input.body,
    from_email: listConfig.fromEmail,
    status: 'draft' as const,
  };

  const url = `${base.replace(/\/+$/, '')}/api/campaigns`;
  const res = await fetch(url, {
    method: 'POST',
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
      error: `Listmonk avviste utkastet (HTTP ${res.status}).`,
      status: res.status,
    };
  }

  const json = (await res.json()) as ListmonkCampaignCreateResponse;
  const campaignId = json.data?.id;
  const status = (json.data?.status ?? 'draft').toLowerCase();
  if (typeof campaignId !== 'number') {
    return { ok: false, error: 'Listmonk returnerte ikke kampanje-id.', status: 502 };
  }
  if (status !== 'draft') {
    return {
      ok: false,
      error: `Forventet status draft, fikk «${status}» — utkastet ble ikke godtatt.`,
      status: 409,
    };
  }

  return { ok: true, campaignId, status: 'draft' };
}