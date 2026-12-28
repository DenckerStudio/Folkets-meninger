import {
  isListmonkCalendarConfigured,
  resolveListmonkApiBase,
  resolveListmonkAuthHeader,
} from '@/lib/admin/redaksjonell-kalender/channel-env';
import { fetchJsonWithTimeout } from '@/lib/admin/redaksjonell-kalender/http';

type ListmonkListRow = {
  id: number;
  name?: string | null;
  type?: string | null;
  subscriber_count?: number;
  active_subscriber_count?: number;
  tags?: string[] | null;
};

type ListmonkListsResponse = {
  data?: {
    results?: ListmonkListRow[];
    total?: number;
  };
};

type ListmonkCampaignRow = {
  id: number;
  name?: string | null;
  subject?: string | null;
  status?: string | null;
  views?: number;
  clicks?: number;
  started_at?: string | null;
  updated_at?: string | null;
};

type ListmonkCampaignsResponse = {
  data?: {
    results?: ListmonkCampaignRow[];
  };
};

export type ListmonkListStatusRow = {
  id: number;
  name: string;
  subscriberCount: number;
  type: string | null;
};

export type ListmonkCampaignResultRow = {
  id: number;
  name: string;
  status: string;
  views: number;
  clicks: number;
  updatedAt: string | null;
};

export type ListmonkStudioOverview =
  | {
      ok: true;
      configured: boolean;
      subscriberTotal: number;
      lists: ListmonkListStatusRow[];
      campaigns: ListmonkCampaignResultRow[];
    }
  | {
      ok: false;
      configured: boolean;
      error: string;
    };

/** Native Listmonk-oversikt for Publiseringsstudio. */
export async function loadListmonkStudioOverview(): Promise<ListmonkStudioOverview> {
  const configured = isListmonkCalendarConfigured();
  if (!configured) {
    return {
      ok: true,
      configured: false,
      subscriberTotal: 0,
      lists: [],
      campaigns: [],
    };
  }

  const base = resolveListmonkApiBase();
  const auth = resolveListmonkAuthHeader();
  if (!base || !auth) {
    return {
      ok: false,
      configured: false,
      error: 'Listmonk API er ikke konfigurert.',
    };
  }

  const headers = { Authorization: auth, Accept: 'application/json' };

  try {
    const listsUrl = `${base.replace(/\/+$/, '')}/api/lists?per_page=50`;
    const campaignsUrl = `${base.replace(/\/+$/, '')}/api/campaigns?per_page=12&no_body=true&order_by=updated_at&order=DESC`;

    const [listsJson, campaignsJson] = await Promise.all([
      fetchJsonWithTimeout<ListmonkListsResponse>(listsUrl, { headers }),
      fetchJsonWithTimeout<ListmonkCampaignsResponse>(campaignsUrl, { headers }),
    ]);

    const listRows = listsJson.data?.results ?? [];
    const lists: ListmonkListStatusRow[] = listRows.map((row) => ({
      id: row.id,
      name: row.name?.trim() || `Liste ${row.id}`,
      subscriberCount:
        typeof row.active_subscriber_count === 'number'
          ? row.active_subscriber_count
          : typeof row.subscriber_count === 'number'
            ? row.subscriber_count
            : 0,
      type: row.type?.trim() || null,
    }));

    const subscriberTotal = lists.reduce((sum, row) => sum + row.subscriberCount, 0);

    const campaignRows = campaignsJson.data?.results ?? [];
    const campaigns: ListmonkCampaignResultRow[] = campaignRows.map((row) => ({
      id: row.id,
      name: (row.subject?.trim() || row.name?.trim() || `Kampanje ${row.id}`).slice(0, 200),
      status: (row.status ?? 'draft').toLowerCase(),
      views: typeof row.views === 'number' ? row.views : 0,
      clicks: typeof row.clicks === 'number' ? row.clicks : 0,
      updatedAt: row.updated_at?.trim() || row.started_at?.trim() || null,
    }));

    return {
      ok: true,
      configured: true,
      subscriberTotal,
      lists,
      campaigns,
    };
  } catch {
    return {
      ok: false,
      configured: true,
      error: 'Listmonk svarer ikke akkurat nå. Prøv igjen om litt.',
    };
  }
}