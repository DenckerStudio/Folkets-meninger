import 'server-only';

import { cache } from 'react';
import {
  mapDetailToListItem,
  getVoteTotalsForIssues,
  type SakListItem,
  type StortingetSakDetail,
} from './stortinget';
import { resolveSakStatusFromSources } from './sak-status';
import type { SakIssueMeta } from './stortinget-detail-cache-types';

export async function getSak(id: string): Promise<SakListItem | null> {
  const bundle = await getSakPageBundle(id);
  return bundle?.sak ?? null;
}

async function loadSakPageBundle(
  rawId: string,
): Promise<{
  sak: SakListItem;
  detail: StortingetSakDetail;
  issueMeta: SakIssueMeta | null;
} | null> {
  const { normalizeDashboardSakRouteId } = await import(
    './sak/research-topic-dedicated-issue'
  );
  const id = normalizeDashboardSakRouteId(rawId);
  const { getDedicatedResearchTopicSakBundle } = await import(
    './sak/dedicated-research-topic-bundle'
  );
  const dedicatedBundle = await getDedicatedResearchTopicSakBundle(id);
  if (dedicatedBundle) {
    return dedicatedBundle;
  }

  const { getCachedSakDetail, getSakIssueMeta } = await import('./stortinget-detail-cache.server');
  const { getLiveListExportFields } = await import('./stortinget-saker-cache');
  const detail = await getCachedSakDetail(id);
  if (!detail) return null;

  const [voteTotals, issueMeta, listFields] = await Promise.all([
    getVoteTotalsForIssues([id]),
    getSakIssueMeta(id),
    getLiveListExportFields(id),
  ]);
  const sak = mapDetailToListItem(detail, voteTotals[id] ?? { for: 0, against: 0, abstain: 0, total: 0 });
  sak.status = resolveSakStatusFromSources({
    ferdigbehandlet:
      typeof detail.ferdigbehandlet === 'boolean'
        ? detail.ferdigbehandlet
        : issueMeta?.ferdigbehandlet ?? null,
    cachedStatus: issueMeta?.status ?? sak.status,
    numericStatus: listFields?.numericStatus ?? (typeof detail.status === 'number' ? detail.status : null),
    listInnstilling: listFields?.listInnstilling,
  });
  if (typeof listFields?.numericStatus === 'number') {
    sak.stortingetNumericStatus = listFields.numericStatus;
  }
  if (listFields?.listInnstilling) {
    sak.listInnstilling = listFields.listInnstilling;
  }

  if (issueMeta) {
    if (issueMeta.lastUpdatedAt && !sak.date) {
      sak.date = issueMeta.lastUpdatedAt.split('T')[0];
    }
    if (issueMeta.votingClosesAt) {
      const closesMs = new Date(issueMeta.votingClosesAt).getTime();
      if (closesMs <= Date.now()) {
        sak.votingOpen = false;
        sak.votingDaysLeft = 0;
      } else if (sak.status !== 'closed') {
        sak.votingOpen = true;
        sak.votingDaysLeft = Math.max(1, Math.ceil((closesMs - Date.now()) / 86_400_000));
      }
    }
  }

  if (sak.status === 'closed') {
    sak.votingOpen = false;
  }

  return { sak, detail, issueMeta };
}

/** Én forespørsel per React-render (metadata + page deler resultat). */
export const getSakPageBundle = cache(loadSakPageBundle);