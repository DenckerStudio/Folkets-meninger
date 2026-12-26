import 'server-only';

import { getPolitikereOversikt } from '@/lib/politikere-oversikt-load';
import {
  listTopSearchQueriesSince,
  searchQueryLogsExistSince,
} from '@/lib/search/search-query-log.server';
import {
  fetchRybbitTopPages,
  readRybbitAdminClientConfigFromEnv,
} from '@/lib/admin/analytics/rybbit-admin-client.shared';
import { aggregateTopEntitiesFromRybbitPages } from '@/lib/blog/about-suggestions-traffic.shared';
import { getParticipationTotalsBatch } from '@/lib/issue-participation-totals';
import { getServiceSupabase } from '@/lib/supabase';
import type {
  AboutEditorialCrossRef,
  AboutEditorialSignals,
  EditorialHearingRow,
  EditorialIssueRow,
  EditorialMediaRow,
  EditorialSporsmalRow,
} from '@/lib/blog/about-suggestions-editorial.types';

export type { AboutEditorialSignals } from '@/lib/blog/about-suggestions-editorial.types';

type EditorialPeriodDays = 7 | 30;

function periodStartIso(days: EditorialPeriodDays): string {
  const start = new Date();
  start.setUTCDate(start.getUTCDate() - days);
  return start.toISOString();
}

function airDateOnOrAfter(airDate: string, sinceIso: string): boolean {
  const parsed = Date.parse(airDate);
  const since = Date.parse(sinceIso);
  if (Number.isNaN(parsed) || Number.isNaN(since)) return false;
  return parsed >= since;
}

async function resolvePoliticianNames(ids: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!ids.length) return map;
  try {
    const politikere = await getPolitikereOversikt();
    for (const id of ids) {
      const rep = politikere.find((row) => String(row.id) === String(id));
      if (!rep) continue;
      const name = [rep.fornavn, rep.etternavn].filter(Boolean).join(' ').trim();
      if (name) map.set(id, name);
    }
  } catch {
    /* fallback below */
  }
  for (const id of ids) {
    if (!map.has(id)) map.set(id, `Politiker ${id}`);
  }
  return map;
}

async function resolveSakTitles(ids: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!ids.length || !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return map;
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('stortinget_issues')
    .select('id, title, category, status')
    .in('id', [...new Set(ids)]);
  if (error || !data) return map;
  for (const row of data) {
    const id = typeof row.id === 'string' ? row.id : '';
    const title = typeof row.title === 'string' ? row.title.trim() : '';
    if (id && title) {
      map.set(id, title);
    }
  }
  return map;
}

async function loadCrossRef(args: {
  politicianIds: string[];
  issueIds: string[];
  since7Iso: string;
}): Promise<AboutEditorialCrossRef> {
  const mediaByPolitician = new Map<string, EditorialMediaRow[]>();
  const issuesById = new Map<string, EditorialIssueRow>();
  const hearingsByIssue = new Map<string, EditorialHearingRow[]>();
  const sporsmalByPolitician = new Map<string, EditorialSporsmalRow[]>();
  const opinionCountsByIssue = new Map<string, number>();
  const pollVoteTotalsByIssue = new Map<string, number>();

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return {
      mediaByPolitician,
      issuesById,
      hearingsByIssue,
      sporsmalByPolitician,
      stanceTotalsByIssue: new Map(),
      opinionCountsByIssue,
      pollVoteTotalsByIssue,
    };
  }

  const service = getServiceSupabase();
  const uniquePoliticians = [...new Set(args.politicianIds)];
  const uniqueIssues = [...new Set(args.issueIds)];

  if (uniquePoliticians.length > 0) {
    const media = await service
      .from('politician_media_appearances')
      .select('politician_id, episode_title, air_date, topic, summary_stance, source')
      .in('politician_id', uniquePoliticians)
      .order('air_date', { ascending: false })
      .limit(120);
    if (!media.error && Array.isArray(media.data)) {
      for (const row of media.data) {
        const politicianId =
          typeof row.politician_id === 'string' ? row.politician_id.trim() : '';
        const airDate = typeof row.air_date === 'string' ? row.air_date : '';
        const source = typeof row.source === 'string' ? row.source : '';
        if (!politicianId || !airDateOnOrAfter(airDate, args.since7Iso)) continue;
        if (source && !/nrk debatten/i.test(source)) continue;
        const episodeTitle =
          typeof row.episode_title === 'string' ? row.episode_title.trim() : '';
        const topic = typeof row.topic === 'string' ? row.topic.trim() : '';
        const summaryStance =
          typeof row.summary_stance === 'string' ? row.summary_stance.trim() : '';
        if (!episodeTitle || !topic) continue;
        const list = mediaByPolitician.get(politicianId) ?? [];
        if (list.length >= 4) continue;
        list.push({ episodeTitle, airDate, topic, summaryStance });
        mediaByPolitician.set(politicianId, list);
      }
    }

    for (const politicianId of uniquePoliticians) {
      const sp = await service
        .from('stortinget_sporsmal')
        .select('id, title, datert_dato')
        .or(
          `sporsmal_fra_id.eq.${politicianId},besvart_av_id.eq.${politicianId},sporsmal_til_id.eq.${politicianId}`,
        )
        .gte('datert_dato', args.since7Iso.slice(0, 10))
        .order('datert_dato', { ascending: false })
        .limit(5);
      if (!sp.error && Array.isArray(sp.data)) {
        const rows: EditorialSporsmalRow[] = [];
        for (const row of sp.data) {
          const id = typeof row.id === 'string' ? row.id : '';
          const title = typeof row.title === 'string' ? row.title.trim() : '';
          const datertDato =
            typeof row.datert_dato === 'string' ? row.datert_dato.slice(0, 10) : null;
          if (id && title) rows.push({ id, title, datertDato });
        }
        if (rows.length > 0) sporsmalByPolitician.set(politicianId, rows);
      }
    }
  }

  if (uniqueIssues.length > 0) {
    const issues = await service
      .from('stortinget_issues')
      .select('id, title, category, status')
      .in('id', uniqueIssues);
    if (!issues.error && Array.isArray(issues.data)) {
      for (const row of issues.data) {
        const id = typeof row.id === 'string' ? row.id : '';
        const title = typeof row.title === 'string' ? row.title.trim() : '';
        if (!id || !title) continue;
        issuesById.set(id, {
          id,
          title,
          category: typeof row.category === 'string' ? row.category : null,
          status: typeof row.status === 'string' ? row.status : null,
        });
      }
    }

    const hearings = await service
      .from('stortinget_hearings')
      .select('id, stortinget_issue_id, tittel, tema, detail_json')
      .in('stortinget_issue_id', uniqueIssues)
      .limit(80);
    if (!hearings.error && Array.isArray(hearings.data)) {
      for (const row of hearings.data) {
        const issueId =
          typeof row.stortinget_issue_id === 'string' ? row.stortinget_issue_id : '';
        const id = typeof row.id === 'string' ? row.id : '';
        const title = typeof row.tittel === 'string' ? row.tittel.trim() : '';
        const tema = typeof row.tema === 'string' ? row.tema.trim() : null;
        if (!issueId || !id || !title) continue;
        const list = hearingsByIssue.get(issueId) ?? [];
        if (list.length >= 3) continue;
        list.push({ id, title, tema });
        hearingsByIssue.set(issueId, list);
      }
    }

    const opinions = await service
      .from('citizen_opinions')
      .select('stortinget_issue_id')
      .in('stortinget_issue_id', uniqueIssues)
      .gte('created_at', args.since7Iso);
    if (!opinions.error && Array.isArray(opinions.data)) {
      for (const row of opinions.data) {
        const issueId =
          typeof row.stortinget_issue_id === 'string' ? row.stortinget_issue_id : '';
        if (!issueId) continue;
        opinionCountsByIssue.set(issueId, (opinionCountsByIssue.get(issueId) ?? 0) + 1);
      }
    }

    const polls = await service
      .from('polls')
      .select('id, stortinget_issue_id')
      .in('stortinget_issue_id', uniqueIssues)
      .eq('track', 'stortinget');
    const pollIds = (polls.data ?? [])
      .map((row) => (typeof row.id === 'string' ? row.id : ''))
      .filter(Boolean);
    if (pollIds.length > 0) {
      const votes = await service.from('poll_votes').select('poll_id').in('poll_id', pollIds);
      if (!votes.error && Array.isArray(votes.data)) {
        const pollToIssue = new Map<string, string>();
        for (const row of polls.data ?? []) {
          const pollId = typeof row.id === 'string' ? row.id : '';
          const issueId =
            typeof row.stortinget_issue_id === 'string' ? row.stortinget_issue_id : '';
          if (pollId && issueId) pollToIssue.set(pollId, issueId);
        }
        for (const row of votes.data) {
          const pollId = typeof row.poll_id === 'string' ? row.poll_id : '';
          const issueId = pollToIssue.get(pollId);
          if (!issueId) continue;
          pollVoteTotalsByIssue.set(
            issueId,
            (pollVoteTotalsByIssue.get(issueId) ?? 0) + 1,
          );
        }
      }
    }
  }

  const stanceTotalsByIssue = uniqueIssues.length
    ? await getParticipationTotalsBatch(uniqueIssues)
    : {};

  const stanceMap = new Map<string, { for: number; against: number; abstain: number; total: number }>();
  for (const [issueId, totals] of Object.entries(stanceTotalsByIssue)) {
    stanceMap.set(issueId, {
      for: totals.for,
      against: totals.against,
      abstain: totals.abstain,
      total: totals.total,
    });
  }

  return {
    mediaByPolitician,
    issuesById,
    hearingsByIssue,
    sporsmalByPolitician,
    stanceTotalsByIssue: stanceMap,
    opinionCountsByIssue,
    pollVoteTotalsByIssue,
  };
}

export async function loadAboutEditorialSignals(): Promise<AboutEditorialSignals> {
  const since7Iso = periodStartIso(7);
  const since30Iso = periodStartIso(30);
  const emptyCrossRef: AboutEditorialCrossRef = {
    mediaByPolitician: new Map(),
    issuesById: new Map(),
    hearingsByIssue: new Map(),
    sporsmalByPolitician: new Map(),
    stanceTotalsByIssue: new Map(),
    opinionCountsByIssue: new Map(),
    pollVoteTotalsByIssue: new Map(),
  };

  const [topSearchQueries7, topSearchQueries30, searchLogDataAvailable] = await Promise.all([
    listTopSearchQueriesSince(since7Iso),
    listTopSearchQueriesSince(since30Iso),
    searchQueryLogsExistSince(since7Iso),
  ]);

  const rybbit = readRybbitAdminClientConfigFromEnv();
  if (!rybbit) {
    const hasLiveSignals =
      topSearchQueries7.length > 0 ||
      topSearchQueries30.length > 0;
    return {
      hasLiveSignals,
      searchLogDataAvailable,
      topPoliticians7: [],
      topPoliticians30: [],
      topSaker7: [],
      topSaker30: [],
      topSearchQueries7,
      topSearchQueries30,
      politicianNames: new Map(),
      sakTitles: new Map(),
      crossRef: emptyCrossRef,
    };
  }

  const [pages7, pages30] = await Promise.all([
    fetchRybbitTopPages(rybbit, 7),
    fetchRybbitTopPages(rybbit, 30),
  ]);

  const aggregated7 = aggregateTopEntitiesFromRybbitPages(pages7 ?? []);
  const aggregated30 = aggregateTopEntitiesFromRybbitPages(pages30 ?? []);

  const politicianIds = [
    ...aggregated7.politicians.slice(0, 5).map((row) => row.id),
    ...aggregated30.politicians.slice(0, 5).map((row) => row.id),
  ];
  const issueIds = [
    ...aggregated7.saker.slice(0, 5).map((row) => row.id),
    ...aggregated30.saker.slice(0, 5).map((row) => row.id),
  ];

  const [politicianNames, sakTitles, crossRef] = await Promise.all([
    resolvePoliticianNames([...new Set(politicianIds)]),
    resolveSakTitles([...new Set(issueIds)]),
    loadCrossRef({
      politicianIds: [...new Set(politicianIds)],
      issueIds: [...new Set(issueIds)],
      since7Iso,
    }),
  ]);

  const hasLiveSignals =
    aggregated7.politicians.length > 0 ||
    aggregated7.saker.length > 0 ||
    aggregated30.politicians.length > 0 ||
    aggregated30.saker.length > 0 ||
    topSearchQueries7.length > 0 ||
    topSearchQueries30.length > 0;

  return {
    hasLiveSignals,
    searchLogDataAvailable,
    topPoliticians7: aggregated7.politicians,
    topPoliticians30: aggregated30.politicians,
    topSaker7: aggregated7.saker,
    topSaker30: aggregated30.saker,
    topSearchQueries7,
    topSearchQueries30,
    politicianNames,
    sakTitles,
    crossRef,
  };
}