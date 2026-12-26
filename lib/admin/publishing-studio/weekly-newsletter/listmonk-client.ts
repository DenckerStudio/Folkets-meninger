import {
  resolveListmonkApiBase,
  resolveListmonkAuthHeader,
} from '@/lib/admin/redaksjonell-kalender/channel-env';
import { fetchJsonWithTimeout } from '@/lib/admin/redaksjonell-kalender/http';

export type ListmonkDraftCreateInput = {
  name: string;
  subject: string;
  body: string;
};

export type ListmonkDraftCreateResult =
  | { ok: true; campaignId: number; status: 'draft' }
  | { ok: false; error: string; status: number };

type ListmonkListsResponse = {
  data?: {
    results?: Array<{ id: number }>;
  };
};

type ListmonkCampaignCreateResponse = {
  data?: {
    id?: number;
    status?: string;
  };
};

async function resolveDefaultListIds(): Promise<number[]> {
  const fromEnv = process.env.LISTMONK_NEWSLETTER_LIST_IDS?.trim();
  if (fromEnv) {
    return fromEnv
      .split(',')
      .map((part) => Number.parseInt(part.trim(), 10))
      .filter((id) => Number.isFinite(id) && id > 0);
  }

  const base = resolveListmonkApiBase();
  const auth = resolveListmonkAuthHeader();
  if (!base || !auth) return [];

  const url = `${base.replace(/\/+$/, '')}/api/lists?per_page=1`;
  const json = await fetchJsonWithTimeout<ListmonkListsResponse>(url, {
    headers: { Authorization: auth, Accept: 'application/json' },
  });
  const id = json.data?.results?.[0]?.id;
  return typeof id === 'number' ? [id] : [];
}

/** Oppretter kun kampanje med status draft — aldri send. */
export async function createListmonkDraftCampaign(
  input: ListmonkDraftCreateInput,
): Promise<ListmonkDraftCreateResult> {
  const base = resolveListmonkApiBase();
  const auth = resolveListmonkAuthHeader();
  if (!base || !auth) {
    return { ok: false, error: 'Listmonk API er ikke konfigurert.', status: 503 };
  }

  const lists = await resolveDefaultListIds();
  if (lists.length === 0) {
    return { ok: false, error: 'Fant ingen Listmonk-liste for utkast.', status: 503 };
  }

  const fromEmail = process.env.LISTMONK_FROM_EMAIL?.trim();
  if (!fromEmail) {
    return { ok: false, error: 'LISTMONK_FROM_EMAIL må settes for API-utkast.', status: 503 };
  }

  const payload = {
    name: input.name.slice(0, 200),
    subject: input.subject.slice(0, 240),
    lists,
    type: 'regular',
    content_type: 'html',
    body: input.body,
    from_email: fromEmail,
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