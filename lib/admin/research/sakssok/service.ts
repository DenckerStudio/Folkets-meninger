import {
  sakssokDossierSchema,
  sakssokSubSearchSchema,
  type SakssokSubSearch,
} from '@/lib/admin/research/sakssok/schema';
import { buildDefaultSubSearches, mergeSubSearchOverrides } from '@/lib/admin/research/sakssok/sub-searches';
import { normalizeSubSearchRows } from '@/lib/admin/research/sakssok/sub-search-normalize';
import { buildDossierFromHits } from '@/lib/admin/research/sakssok/dossier-builder';
import {
  buildAiRelevanceCandidateHits,
  logAiRelevanceCandidateOmissions,
  filterHitsForDossier,
} from '@/lib/admin/research/sakssok/hit-relevance';
import { buildSakssokFactReceipt, formatSakssokFactReceipt } from '@/lib/admin/research/sakssok/fact-receipt';
import { dedupeHitsByNormalizedTitle } from '@/lib/admin/research/fagmedier/title-dedupe';
import {
  beginSakssokSearchJob,
  endSakssokSearchJob,
  enrichHitsWithPageText,
  runSubSearch,
} from '@/lib/admin/research/sakssok/search-sources';
import { presentSourceHit } from '@/lib/admin/research/sakssok/source-hit-presentation';
import { postProcessStortingetEnrichedHits } from '@/lib/admin/research/sakssok/stortinget-body-text';
import {
  canonicalSakssokSourceUrl,
  pickPreferredDuplicateHit,
} from '@/lib/admin/research/sakssok/source-url-canonical';
import { haystackForHit } from '@/lib/admin/research/sakssok/hit-relevance';
import { textRelevanceScore } from '@/lib/admin/research/sakssok/query-terms';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import type { SakssokSourceFetchDiagnostic } from '@/lib/admin/research/sakssok/schema';
import { englishQueriesForDossierFilter } from '@/lib/admin/research/sakssok/english-filter-terms';
import {
  filterHitsByLocalAiRelevance,
  proposeSubSearchesWithLocalAi,
} from '@/lib/admin/research/sakssok/local-ai';
import { sakssokLog, sakssokLogTiming } from '@/lib/admin/research/sakssok/run-log';
import {
  assertSakssokJobActive,
  createSakssokDossierJobControl,
  isSakssokJobTimeoutError,
  sakssokJobTimeoutError,
  withSakssokJobTimeout,
  type SakssokDossierJobControl,
} from '@/lib/admin/research/sakssok/dossier-job-guard';
import {
  enqueueSakssokJob,
  getActiveSakssokDossierId,
  isSakssokJobRunning,
  resolveSakssokDossierJobTimeoutMs,
  staleRunningCutoffIso,
} from '@/lib/admin/research/sakssok/job-queue';
import { getServiceSupabase } from '@/lib/supabase';

export type SakssokDossierRow = {
  id: string;
  problem_statement: string;
  status: 'queued' | 'running' | 'done' | 'failed';
  progress: Record<string, unknown>;
  sub_searches: SakssokSubSearch[];
  dossier: unknown;
  fact_receipt: string | null;
  error: string | null;
  blog_draft_slug: string | null;
  poll_draft_id: string | null;
  created_at: string;
  updated_at: string;
  started_at?: string | null;
};

let recoveredStale = false;

async function recoverStaleRunningDossiersOnce(): Promise<void> {
  if (recoveredStale) return;
  recoveredStale = true;
  const supabase = getServiceSupabase();
  await supabase
    .from('research_sakssok_dossiers')
    .update({
      status: 'failed',
      error: 'Jobben ble avbrutt etter omstart eller lang kjøring uten svar',
      finished_at: new Date().toISOString(),
      progress: { phase: 'feilet', message: 'Stale running' },
    })
    .eq('status', 'running')
    .lt('started_at', staleRunningCutoffIso());

  const { data: queued } = await supabase
    .from('research_sakssok_dossiers')
    .select('id')
    .eq('status', 'queued')
    .order('created_at', { ascending: true })
    .limit(30);
  for (const row of queued ?? []) {
    if (typeof row.id === 'string') queueSakssokJob(row.id);
  }

  const { data: orphaned } = await supabase
    .from('research_sakssok_dossiers')
    .select('id')
    .eq('status', 'running')
    .gte('started_at', staleRunningCutoffIso())
    .limit(10);
  for (const row of orphaned ?? []) {
    if (typeof row.id !== 'string') continue;
    if (isSakssokJobRunning(row.id)) continue;
    await supabase
      .from('research_sakssok_dossiers')
      .update({
        status: 'queued',
        error: null,
        progress: { phase: 'gjenopptar', message: 'Jobben startes på nytt etter omstart' },
      })
      .eq('id', row.id)
      .eq('status', 'running');
    queueSakssokJob(row.id);
  }
}

/** True when an in-flight queue worker already owns this dossier. */
export function shouldSkipDossierJobBecauseActive(
  status: SakssokDossierRow['status'],
  dossierId: string,
): boolean {
  return status === 'running' && isSakssokJobRunning(dossierId);
}

export async function listSakssokDossiers(limit = 30): Promise<SakssokDossierRow[]> {
  await recoverStaleRunningDossiersOnce();
  const supabase = getServiceSupabase();
  const { data, error } = await supabase
    .from('research_sakssok_dossiers')
    .select(
      'id, problem_statement, status, progress, sub_searches, dossier, fact_receipt, error, blog_draft_slug, poll_draft_id, created_at, updated_at, started_at',
    )
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as SakssokDossierRow[];
}

export async function getSakssokDossierById(id: string): Promise<SakssokDossierRow | null> {
  await recoverStaleRunningDossiersOnce();
  const supabase = getServiceSupabase();
  const { data, error } = await supabase
    .from('research_sakssok_dossiers')
    .select(
      'id, problem_statement, status, progress, sub_searches, dossier, fact_receipt, error, blog_draft_slug, poll_draft_id, created_at, updated_at, started_at',
    )
    .eq('id', id.trim())
    .maybeSingle();
  if (error) throw error;
  return (data as SakssokDossierRow | null) ?? null;
}

export async function createSakssokDossier(input: {
  problemStatement: string;
  subSearches?: SakssokSubSearch[];
  createdBy?: string | null;
}): Promise<SakssokDossierRow> {
  const statement = input.problemStatement.trim();
  const defaults = buildDefaultSubSearches(statement);
  const aiSubs = await proposeSubSearchesWithLocalAi(statement);
  const withAi = aiSubs
    ? mergeSubSearchOverrides(defaults, aiSubs)
    : defaults;
  const subSearches = normalizeSubSearchRows(
    mergeSubSearchOverrides(withAi, input.subSearches),
    statement,
  );
  const supabase = getServiceSupabase();
  const { data, error } = await supabase
    .from('research_sakssok_dossiers')
    .insert({
      problem_statement: statement,
      status: 'queued',
      sub_searches: subSearches,
      created_by: input.createdBy ?? null,
      progress: { phase: 'queued', total_sub_searches: subSearches.filter((s) => s.enabled).length },
    })
    .select(
      'id, problem_statement, status, progress, sub_searches, dossier, fact_receipt, error, blog_draft_slug, poll_draft_id, created_at, updated_at, started_at',
    )
    .single();
  if (error) throw error;
  return data as SakssokDossierRow;
}

async function patchDossier(
  id: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const supabase = getServiceSupabase();
  const { error } = await supabase.from('research_sakssok_dossiers').update(patch).eq('id', id);
  if (error) throw error;
}

async function patchDossierIfStatus(
  id: string,
  patch: Record<string, unknown>,
  expectedStatus: string | readonly string[],
): Promise<boolean> {
  const supabase = getServiceSupabase();
  let query = supabase.from('research_sakssok_dossiers').update(patch).eq('id', id);
  if (Array.isArray(expectedStatus)) {
    query = query.in('status', [...expectedStatus]);
  } else {
    query = query.eq('status', expectedStatus);
  }
  const { data, error } = await query.select('id');
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}

async function patchDossierForJob(
  id: string,
  patch: Record<string, unknown>,
  control: SakssokDossierJobControl,
): Promise<boolean> {
  assertSakssokJobActive(control);
  return patchDossierIfStatus(id, patch, 'running');
}

async function failSakssokDossierJob(
  dossierId: string,
  message: string,
  subSearches: SakssokSubSearch[],
): Promise<void> {
  try {
    await patchDossierIfStatus(
      dossierId,
      {
        status: 'failed',
        error: message,
        finished_at: new Date().toISOString(),
        progress: { phase: 'feilet', message },
        sub_searches: subSearches,
      },
      'running',
    );
  } catch {
    // Unngå at køen stopper ved DB-feil ved statusoppdatering.
  }
}

type SakssokJobRuntimeState = {
  subSearches: SakssokSubSearch[];
};

async function runSakssokDossierJobBody(
  dossierId: string,
  control: SakssokDossierJobControl,
  runtime: SakssokJobRuntimeState,
): Promise<void> {
  let subSearches: SakssokSubSearch[] = [];
  try {
    const row = await getSakssokDossierById(dossierId);
    if (!row) return;
    if (row.status === 'done') return;
    if (shouldSkipDossierJobBecauseActive(row.status, dossierId)) {
      return;
    }

    const jobStarted = await patchDossierIfStatus(
      dossierId,
      {
        status: 'running',
        started_at: new Date().toISOString(),
        error: null,
        progress: {
          phase: 'søker',
          completed_sub_searches: 0,
          total_sub_searches: row.sub_searches.filter((s) => s.enabled).length,
        },
      },
      ['queued', 'running'],
    );
    if (!jobStarted) return;

    subSearches = row.sub_searches.map((s) => sakssokSubSearchSchema.parse(s));
    runtime.subSearches = subSearches;
    const allHits: SakssokSourceHit[] = [];
    const fetchDiagnostics: SakssokSourceFetchDiagnostic[] = [];
    let completed = 0;
    const loadNotes: string[] = [];
    const jobStart = Date.now();
    sakssokLog('job_start', {
      dossier_id: dossierId,
      problem_len: row.problem_statement.length,
      sub_searches: subSearches.filter((s) => s.enabled).length,
    });

    const fagStart = Date.now();
    const fagLoad = await beginSakssokSearchJob(row.problem_statement);
    const searchCtx = fagLoad.context;
    sakssokLogTiming('fagmedier_load', fagStart, {
      rows: fagLoad.fagmedierCount,
      truncated: fagLoad.fagmedierTruncated,
      error: fagLoad.fagmedierError ? true : false,
    });
    if (fagLoad.fagmedierError) loadNotes.push(fagLoad.fagmedierError);
    if (fagLoad.fagmedierTruncated) {
      loadNotes.push(
        'Fagmedier-tabellen ble kuttet ved sidegrense — ikke alle rader ble søkt gjennom.',
      );
    }

    for (const sub of subSearches) {
      if (!sub.enabled) continue;
      await patchDossierForJob(
        dossierId,
        {
          progress: {
            phase: `sub:${sub.id}`,
            completed_sub_searches: completed,
            total_sub_searches: subSearches.filter((s) => s.enabled).length,
            message: sub.label,
          },
          sub_searches: subSearches.map((item) =>
            item.id === sub.id ? { ...item, status: 'running' } : item,
          ),
        },
        control,
      );
      const subStart = Date.now();
      const result = await runSubSearch(sub, searchCtx);
      sakssokLogTiming(`sub_${sub.id}`, subStart, {
        hits: result.hits.length,
        error: result.error ? true : false,
      });
      if (result.error) loadNotes.push(result.error);
      const maxFetches =
        sub.id === 'argumenter' ? 22 : sub.id === 'stortinget' ? 18 : sub.id === 'myndighet' ? 14 : 10;
      const fetchedHits = await enrichHitsWithPageText(result.hits, {
        maxFetches,
        problemProfile: searchCtx.problemProfile,
        fetchDiagnostics,
      });
      const enriched = postProcessStortingetEnrichedHits(
        fetchedHits,
        searchCtx.problemProfile,
      );
      allHits.push(...enriched);
      completed += 1;
      const status = result.error && enriched.length === 0 ? 'failed' : 'done';
      for (const item of subSearches) {
        if (item.id === sub.id) {
          item.status = status;
          item.hit_count = enriched.length;
        }
      }
      await patchDossierForJob(
        dossierId,
        {
          progress: {
            phase: 'søker',
            completed_sub_searches: completed,
            total_sub_searches: subSearches.filter((s) => s.enabled).length,
          },
          sub_searches: subSearches,
        },
        control,
      );
    }

    const mergedHits = dedupeHitsByNormalizedTitle(dedupeHits(allHits));
    sakssokLog('hits_merged', { count: mergedHits.length });

    const englishForFilter = englishQueriesForDossierFilter(
      searchCtx.legalHints.englishTerms,
      searchCtx.eurLexEnglishQueries,
    );
    const { deterministic: deterministicHits, candidates: aiCandidateHits } =
      buildAiRelevanceCandidateHits(mergedHits, searchCtx.problemProfile, {
        englishQueries: englishForFilter,
      });
    logAiRelevanceCandidateOmissions(mergedHits, aiCandidateHits, searchCtx.problemProfile, {
      englishQueries: englishForFilter,
    });
    const strictDeterministicIds = new Set(deterministicHits.map((h) => h.id));

    await patchDossierForJob(
      dossierId,
      {
        progress: {
          phase: 'relevans',
          completed_sub_searches: completed,
          total_sub_searches: subSearches.filter((s) => s.enabled).length,
          message: `Vurderer ${aiCandidateHits.length} kandidatkilder for relevans`,
        },
      },
      control,
    );

    let hitsForDossier = deterministicHits;
    let hitsPreFilteredForDossier = false;
    const aiStart = Date.now();
    const aiRelevant = await filterHitsByLocalAiRelevance({
      problemStatement: row.problem_statement,
      hits: aiCandidateHits.map((h) => ({
        id: h.id,
        title: h.title,
        excerpt: (h.bodyText ?? h.snippet).slice(0, 400),
      })),
      strictDeterministicIds,
    });
    if (aiRelevant.kind === 'ok') {
      hitsForDossier = aiCandidateHits.filter((h) => aiRelevant.relevantIds.has(h.id));
      const minKept = Math.min(
        aiCandidateHits.length,
        Math.max(6, Math.ceil(aiCandidateHits.length * 0.65)),
      );
      if (hitsForDossier.length < minKept && aiCandidateHits.length > hitsForDossier.length) {
        const keptIds = new Set(hitsForDossier.map((h) => h.id));
        const extras = [...aiCandidateHits]
          .filter((h) => !keptIds.has(h.id))
          .sort(
            (a, b) =>
              textRelevanceScore(haystackForHit(b), searchCtx.problemProfile) -
              textRelevanceScore(haystackForHit(a), searchCtx.problemProfile),
          )
          .slice(0, minKept - hitsForDossier.length);
        hitsForDossier = [...hitsForDossier, ...extras];
      }
      const halfCandidates = Math.ceil(aiCandidateHits.length * 0.5);
      if (hitsForDossier.length < halfCandidates) {
        hitsForDossier = aiCandidateHits;
        hitsPreFilteredForDossier = false;
      } else {
        hitsPreFilteredForDossier = true;
      }
      for (const hit of aiCandidateHits) {
        if (aiRelevant.relevantIds.has(hit.id) || strictDeterministicIds.has(hit.id)) continue;
        sakssokLog('ai_relevance_filtered', {
          id: hit.id,
          url: hit.url,
          title: hit.title.slice(0, 120),
        });
      }
      sakssokLogTiming('ai_relevance', aiStart, {
        kept: hitsForDossier.length,
        candidates: aiCandidateHits.length,
        total: mergedHits.length,
      });
    } else if (aiRelevant.kind === 'failed') {
      sakssokLog('ai_relevance_failed', { total: mergedHits.length });
      hitsForDossier = aiCandidateHits.length > 0 ? aiCandidateHits : deterministicHits;
      hitsPreFilteredForDossier = false;
    } else {
      sakssokLog('ai_relevance_unconfigured', {});
      hitsForDossier = aiCandidateHits.length > 0 ? aiCandidateHits : deterministicHits;
      hitsPreFilteredForDossier = false;
    }

    await patchDossierForJob(
      dossierId,
      {
        progress: {
          phase: 'argumenter',
          completed_sub_searches: completed,
          total_sub_searches: subSearches.filter((s) => s.enabled).length,
          message: `Trekker argumenter fra ${hitsForDossier.length} kilder`,
        },
      },
      control,
    );

    const dossierStart = Date.now();
    const dossier = await buildDossierFromHits({
      problemStatement: row.problem_statement,
      hits: hitsForDossier,
      loadNotes,
      relevanceProfile: searchCtx.problemProfile,
      englishQueries: englishForFilter,
      hitsPreFilteredForDossier,
      fetchDiagnostics,
    });
    sakssokLogTiming('dossier_build', dossierStart, {
      arguments_for: dossier.arguments_for.length,
      arguments_against: dossier.arguments_against.length,
      timeline: dossier.timeline.length,
    });
    sakssokDossierSchema.parse(dossier);
    const receiptHits = filterHitsForDossier(hitsForDossier, searchCtx.problemProfile, {
      englishQueries: englishForFilter,
    });
    const receipt = formatSakssokFactReceipt(
      buildSakssokFactReceipt({
        hits: receiptHits.length > 0 ? receiptHits : hitsForDossier,
        dossier,
        fetchDiagnostics,
      }),
    );

    sakssokLogTiming('job_done', jobStart, { dossier_id: dossierId });

    const jobFinished = await patchDossierForJob(
      dossierId,
      {
        status: 'done',
        dossier,
        fact_receipt: receipt,
        finished_at: new Date().toISOString(),
        progress: {
          phase: 'ferdig',
          completed_sub_searches: completed,
          total_sub_searches: subSearches.filter((s) => s.enabled).length,
        },
        sub_searches: subSearches,
      },
      control,
    );
    if (!jobFinished) return;

    assertSakssokJobActive(control);
    const supabase = getServiceSupabase();
    await supabase.from('research_sakssok_draft_receipts').upsert({
      dossier_id: dossierId,
      receipt,
    });
  } catch (error) {
    if (control.signal.aborted) return;
    const message = error instanceof Error ? error.message : 'Ukjent feil';
    await failSakssokDossierJob(dossierId, message, subSearches);
  } finally {
    endSakssokSearchJob();
  }
}

export async function runSakssokDossierJob(dossierId: string): Promise<void> {
  const timeoutMs = resolveSakssokDossierJobTimeoutMs();
  const { control, abort } = createSakssokDossierJobControl();
  const runtime: SakssokJobRuntimeState = { subSearches: [] };
  try {
    await withSakssokJobTimeout(
      runSakssokDossierJobBody(dossierId, control, runtime),
      timeoutMs,
      () => abort(sakssokJobTimeoutError(timeoutMs)),
    );
  } catch (error) {
    if (!isSakssokJobTimeoutError(error) && !control.signal.aborted) {
      throw error;
    }
    const message =
      error instanceof Error ? error.message : 'Sakssøk-jobben avbrøt (tidsfrist).';
    await failSakssokDossierJob(dossierId, message, runtime.subSearches);
  }
}

function dedupeHits(hits: SakssokSourceHit[]): SakssokSourceHit[] {
  const byKey = new Map<string, SakssokSourceHit>();
  for (const hit of hits) {
    const key = canonicalSakssokSourceUrl(hit.url);
    const prev = byKey.get(key);
    byKey.set(key, presentSourceHit(prev ? pickPreferredDuplicateHit(prev, hit) : hit));
  }
  return [...byKey.values()];
}

export function queueSakssokJob(dossierId: string): void {
  enqueueSakssokJob(dossierId, runSakssokDossierJob);
}

export async function updateSakssokSubSearches(
  dossierId: string,
  overrides: SakssokSubSearch[],
): Promise<SakssokDossierRow | null> {
  const row = await getSakssokDossierById(dossierId);
  if (!row) return null;
  if (getActiveSakssokDossierId() === dossierId) {
    throw new Error('Dossier kjører allerede');
  }
  if (row.status === 'running') {
    const started = row.started_at ?? row.updated_at;
    if (started && Date.parse(started) > Date.parse(staleRunningCutoffIso())) {
      throw new Error('Dossier kjører allerede');
    }
  }
  const merged = mergeSubSearchOverrides(
    row.sub_searches.map((s) => sakssokSubSearchSchema.parse(s)),
    overrides,
  );
  await patchDossier(dossierId, { sub_searches: merged, status: 'queued', dossier: {}, error: null });
  return getSakssokDossierById(dossierId);
}