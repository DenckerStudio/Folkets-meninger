import { haystackContainsVariant } from '@/lib/admin/research/sakssok/norwegian-query';
import {
  expandCompoundMorphologyStems,
} from '@/lib/admin/research/sakssok/norwegian-query';
import { sakssokLog } from '@/lib/admin/research/sakssok/run-log';
import type { SakssokRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import { meaningfulQueryTerms } from '@/lib/admin/research/sakssok/query-terms';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import {
  STORTINGET_ACTIVE_SESSION_ID,
  STORTINGET_LATEST_SESSION_ID,
} from '@/lib/stortinget-config';
import { exportIdFromPublicationUrl } from '@/lib/stortinget-publication-url';
import { getSakDetail, type StortingetSak } from '@/lib/stortinget';
import { stortingetUrl, type StortingetFormat } from '@/lib/stortinget-utils';
import { isStortingetSubstantivePublicationUrl } from '@/lib/admin/research/sakssok/hit-relevance';

const FETCH_TIMEOUT_MS = 20_000;

export function recentStortingetSessionIds(count = 3): string[] {
  const seed = STORTINGET_LATEST_SESSION_ID || STORTINGET_ACTIVE_SESSION_ID;
  const match = seed.match(/^(\d{4})-(\d{4})$/);
  if (!match) return [seed, STORTINGET_ACTIVE_SESSION_ID, '2024-2025'].filter(Boolean);
  const out = new Set<string>([seed, STORTINGET_ACTIVE_SESSION_ID]);
  let startYear = Number.parseInt(match[1]!, 10);
  while (out.size < count) {
    startYear -= 1;
    out.add(`${startYear}-${startYear + 1}`);
  }
  return [...out].slice(0, count);
}

export function publicationSearchNeedles(
  problemStatement: string,
  extraTerms: string[],
  corpusVocabulary: Set<string>,
): string[] {
  const terms = [...new Set([...meaningfulQueryTerms(problemStatement), ...extraTerms])];
  const needles = new Set<string>();
  for (const term of terms) {
    const t = term.trim().toLowerCase();
    if (t.length >= 3) needles.add(t);
    for (const stem of expandCompoundMorphologyStems(t, corpusVocabulary)) {
      if (stem.length >= 3) needles.add(stem);
    }
  }
  return [...needles];
}

export function scoreSakListingForNeedles(
  sak: Pick<StortingetSak, 'tittel' | 'korttittel' | 'emne_liste'>,
  needles: string[],
): number {
  const hay = [
    sak.tittel,
    sak.korttittel,
    ...(sak.emne_liste?.map((e) => e.navn) ?? []),
  ]
    .join('\n')
    .toLowerCase();
  let score = 0;
  for (const needle of needles) {
    if (haystackContainsVariant(hay, needle)) {
      score += needle.length >= 6 ? 2 : 1;
    }
  }
  return score;
}

async function fetchSakerListeForSession(sessionId: string): Promise<StortingetSak[]> {
  const res = await fetch(
    stortingetUrl('/eksport/saker', {
      sesjonid: sessionId,
      format: 'json' satisfies StortingetFormat,
    }),
    {
      cache: 'no-store',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    },
  );
  if (!res.ok) {
    sakssokLog('stortinget_saker_session_error', { session: sessionId, status: res.status });
    return [];
  }
  const data = (await res.json()) as { saker_liste?: StortingetSak[] };
  return data.saker_liste ?? [];
}

function publicationHitFromUrl(
  url: string,
  title: string,
  snippet: string,
  index: number,
): SakssokSourceHit | null {
  if (!isStortingetSubstantivePublicationUrl(url)) return null;
  return {
    id: `st:sak-pub:${exportIdFromPublicationUrl(url) ?? index}`,
    title: title.trim().slice(0, 240) || 'Stortinget-publikasjon',
    url,
    domain: 'stortinget.no',
    snippet: snippet.slice(0, 400),
    publishedAt: null,
    sourceType: 'stortinget',
    outlet: 'Innstilling',
  };
}

export async function searchStortingetPublicationsViaSaker(input: {
  problemStatement: string;
  extraTerms: string[];
  corpusVocabulary: Set<string>;
  profile: SakssokRelevanceProfile;
  maxSaker?: number;
  maxHits?: number;
}): Promise<SakssokSourceHit[]> {
  const needles = publicationSearchNeedles(
    input.problemStatement,
    input.extraTerms,
    input.corpusVocabulary,
  );
  if (needles.length === 0) return [];

  const scored: Array<{ sak: StortingetSak; score: number; session: string }> = [];
  for (const session of recentStortingetSessionIds(3)) {
    const liste = await fetchSakerListeForSession(session);
    for (const sak of liste) {
      const score = scoreSakListingForNeedles(sak, needles);
      if (score <= 0) continue;
      scored.push({ sak, score, session });
    }
  }
  scored.sort((a, b) => b.score - a.score);

  const hits: SakssokSourceHit[] = [];
  const seenUrls = new Set<string>();
  const maxSaker = input.maxSaker ?? 14;
  const maxHits = input.maxHits ?? 12;

  for (const entry of scored.slice(0, maxSaker)) {
    const detail = await getSakDetail(String(entry.sak.id), { nextRevalidateSeconds: 3600 });
    if (!detail) continue;
    const refs = detail.publikasjon_referanse_liste ?? [];
    for (const ref of refs) {
      const url = ref.lenke_url?.trim();
      if (!url) continue;
      const normalized = url.split('?')[0] ?? url;
      if (seenUrls.has(normalized)) continue;
      const title =
        ref.lenke_tekst?.trim() ||
        detail.korttittel ||
        detail.tittel ||
        entry.sak.korttittel ||
        entry.sak.tittel;
      const snippet = [
        detail.korttittel ?? detail.tittel,
        detail.emne_liste?.map((e) => e.navn).join(', '),
        entry.sak.henvisning,
      ]
        .filter(Boolean)
        .join(' · ');
      const hit = publicationHitFromUrl(url, title, snippet, hits.length);
      if (!hit) continue;
      seenUrls.add(normalized);
      hits.push(hit);
      if (hits.length >= maxHits) break;
    }
    if (hits.length >= maxHits) break;
  }

  sakssokLog('stortinget_sak_publication_retrieval', {
    needles: needles.length,
    saker_scored: scored.length,
    hits: hits.length,
  });
  return hits;
}