import 'server-only';

import { readLocalAiHubConfig, type LocalAiHubConfig } from '@/lib/admin/local-ai-hub/config';
import { rollupCi, type CiRollup } from '@/lib/admin/local-ai-hub/ci-rollup';
import {
  fetchCiForSha,
  findPullByBranch,
  getPull,
  listPullComments,
  listPullFiles,
  type GithubPull,
} from '@/lib/admin/local-ai-hub/github-client';
import { LOCAL_AI_LABEL_TITLES } from '@/lib/admin/local-ai-hub/labels';
import { parseLocalReviewFromComments } from '@/lib/admin/local-ai-hub/local-review-parser';
import { extractPreviewUrl } from '@/lib/admin/local-ai-hub/preview-link';
import { computePrApprovalEligibility } from '@/lib/admin/local-ai-hub/pr-approval-eligibility';
import { collectTaskTextParts, resolvePrLinkFromTask } from '@/lib/admin/local-ai-hub/pr-link';
import { mapGithubPullFiles } from '@/lib/admin/local-ai-hub/pull-diff';
import { parseVerdictsFromComments, type ReviewVerdictOutcome } from '@/lib/admin/local-ai-hub/verdict-parser';
import { listProjectTasks, type VikunjaTask } from '@/lib/admin/local-ai-hub/vikunja-client';
import {
  mergeInactiveFinishedRowFromCache,
  readInactiveFinishedRowCache,
  writeInactiveFinishedRowCache,
} from '@/lib/admin/local-ai-hub/inactive-finished-row-cache';
import { shouldSkipPullGithubEnrichment } from '@/lib/admin/local-ai-hub/pull-enrichment';
import { shortenUpstreamError } from '@/lib/admin/local-ai-hub/upstream-errors';

export type {
  LocalAiFinishedRow,
  LocalAiOverviewResult,
  LocalAiSuggestionRow,
} from '@/lib/admin/local-ai-hub/overview-types';
import type {
  LocalAiFinishedRow,
  LocalAiOverviewResult,
  LocalAiSuggestionRow,
} from '@/lib/admin/local-ai-hub/overview-types';
import {
  isOpenVikunjaTask,
  shouldIncludeFinishedOverviewRow,
} from '@/lib/admin/local-ai-hub/overview-open-filter';

async function enrichPullRow(
  config: Extract<LocalAiHubConfig, { ok: true }>,
  task: VikunjaTask,
  failed: boolean,
): Promise<LocalAiFinishedRow> {
  const text = collectTaskTextParts({
    title: task.title,
    description: task.description,
    comments: task.comments,
  });
  const failureComment =
    failed && task.comments?.length
      ? [...task.comments].sort((a, b) => Date.parse(b.created) - Date.parse(a.created))[0]?.comment ??
        null
      : null;

  const base: LocalAiFinishedRow = {
    taskId: task.id,
    title: task.title,
    failed,
    failureComment,
    pr: null,
    prError: null,
    ci: null,
    ciError: null,
    pixel: 'unknown',
    friction: 'unknown',
    localReview: 'unknown',
    previewUrl: null,
    files: [],
    filesError: null,
    approval: { canApprove: false, reasons: ['Fant ingen tilknyttet pull request'] },
  };

  const inactiveCached = readInactiveFinishedRowCache(task.id);
  if (inactiveCached) {
    return mergeInactiveFinishedRowFromCache(inactiveCached, task, failed, failureComment);
  }

  const link = resolvePrLinkFromTask(task.id, text);
  if (!link) {
    base.prError = 'Fant ingen branch eller PR-lenke i oppgaven';
    return base;
  }

  let pull: GithubPull | null = null;
  let prError: string | null = null;

  if (link.mode === 'branch' && link.branch) {
    const found = await findPullByBranch(
      {
        token: config.githubToken,
        owner: link.owner,
        repo: link.repo,
      },
      link.branch,
    );
    if (!found.ok) {
      prError = found.error;
    } else {
      pull = found.pull;
      if (!pull) prError = `Fant ingen PR for branch ${link.branch}`;
    }
  } else if (link.number) {
    const got = await getPull(
      { token: config.githubToken, owner: link.owner, repo: link.repo },
      link.number,
    );
    if (!got.ok) prError = got.error;
    else pull = got.pull;
  }

  if (!pull) {
    base.prError = prError
      ? shortenUpstreamError(prError, 'Kunne ikke hente pull request')
      : 'Kunne ikke hente pull request';
    return base;
  }

  base.pr = {
    number: pull.number,
    title: pull.title?.trim() || task.title,
    url: pull.html_url,
    state: pull.state,
    merged: pull.merged,
    headSha: pull.head.sha,
    headRef: pull.head.ref,
    mergeable: pull.mergeable,
  };

  let ci: CiRollup | null = null;
  let ciError: string | null = null;
  let pixel: ReviewVerdictOutcome = 'unknown';
  let friction: ReviewVerdictOutcome = 'unknown';
  let localReview: ReviewVerdictOutcome = 'unknown';
  let previewUrl: string | null = null;
  let files = base.files;
  let filesError: string | null = null;
  let rawCi:
    | {
        checkRuns: {
          details_url?: string | null;
          output?: { summary?: string | null; text?: string | null } | null;
        }[];
      }
    | null = null;

  if (shouldSkipPullGithubEnrichment(pull)) {
    base.ci = ci;
    base.ciError = ciError;
    base.pixel = pixel;
    base.friction = friction;
    base.localReview = localReview;
    base.previewUrl = previewUrl;
    base.files = files;
    base.filesError = filesError;
    base.approval = computePrApprovalEligibility({ pull, ci, localReview });
    writeInactiveFinishedRowCache(task.id, base);
    return base;
  }

  const ghOpts = { token: config.githubToken, owner: link.owner, repo: link.repo };
  const [ciSettled, commentsSettled, filesSettled] = await Promise.allSettled([
    fetchCiForSha(ghOpts, pull.head.sha),
    listPullComments(ghOpts, pull.number),
    listPullFiles(ghOpts, pull.number),
  ]);

  if (ciSettled.status === 'fulfilled') {
    if (ciSettled.value.ok) {
      rawCi = ciSettled.value;
      ci = rollupCi(ciSettled.value);
    } else {
      ciError = shortenUpstreamError(ciSettled.value.error, 'Kunne ikke hente CI-status');
    }
  } else {
    ciError = 'Kunne ikke hente CI-status';
  }
  base.ci = ci;
  base.ciError = ciError;

  const commentBodies: string[] = [];
  if (commentsSettled.status === 'fulfilled' && commentsSettled.value.ok) {
    const mapped = commentsSettled.value.comments.map((c) => ({
      body: c.body ?? '',
      created_at: c.created_at,
      author_association: c.author_association,
    }));
    for (const c of mapped) {
      if (c.body) commentBodies.push(c.body);
    }
    const parsed = parseVerdictsFromComments(mapped, pull.head.sha);
    pixel = parsed.pixel;
    friction = parsed.friction;
    localReview = parseLocalReviewFromComments(mapped, pull.head.sha);
  }

  if (filesSettled.status === 'fulfilled') {
    if (filesSettled.value.ok) {
      files = mapGithubPullFiles(filesSettled.value.files);
    } else {
      filesError = shortenUpstreamError(filesSettled.value.error, 'Kunne ikke hente diff');
    }
  } else {
    filesError = 'Kunne ikke hente diff';
  }

  if (rawCi || commentBodies.length > 0) {
    previewUrl = extractPreviewUrl({
      commentBodies,
      checkDetailsUrls: (rawCi?.checkRuns ?? [])
        .map((c) => c.details_url)
        .filter((u): u is string => Boolean(u)),
      checkOutputTexts: (rawCi?.checkRuns ?? []).flatMap((c) =>
        [c.output?.summary, c.output?.text].filter((t): t is string => Boolean(t)),
      ),
    });
  }

  base.pixel = pixel;
  base.friction = friction;
  base.localReview = localReview;
  base.previewUrl = previewUrl;
  base.files = files;
  base.filesError = filesError;
  base.approval = computePrApprovalEligibility({ pull, ci, localReview });
  return base;
}

export async function loadLocalAiOverview(): Promise<LocalAiOverviewResult> {
  const config = readLocalAiHubConfig();
  if (!config.ok) {
    return { ok: false, kind: 'config', missing: config.missing };
  }

  const tasksRes = await listProjectTasks({
    apiUrl: config.apiUrl,
    apiToken: config.apiToken,
    projectId: config.projectId,
  });

  if (!tasksRes.ok) {
    return {
      ok: true,
      ferdig: [],
      forslag: [],
      partialErrors: [shortenUpstreamError(tasksRes.error, 'Kunne ikke hente Vikunja-oppgaver')],
    };
  }

  const ferdigTasks: VikunjaTask[] = [];
  const forslagTasks: VikunjaTask[] = [];

  for (const t of tasksRes.tasks) {
    if (!isOpenVikunjaTask(t)) continue;

    const hasPr = (t.labels ?? []).some((l) => l.title === LOCAL_AI_LABEL_TITLES.pr);
    const hasFailed = (t.labels ?? []).some((l) => l.title === LOCAL_AI_LABEL_TITLES.feilet);
    const hasForslag = (t.labels ?? []).some((l) => l.title === LOCAL_AI_LABEL_TITLES.forslag);

    if (hasPr || hasFailed) ferdigTasks.push(t);
    if (hasForslag) forslagTasks.push(t);
  }

  const enriched = await Promise.allSettled(
    ferdigTasks.map((t) =>
      enrichPullRow(
        config,
        t,
        (t.labels ?? []).some((l) => l.title === LOCAL_AI_LABEL_TITLES.feilet),
      ),
    ),
  );

  const ferdig: LocalAiFinishedRow[] = [];
  const partialErrors: string[] = [];

  for (const row of enriched) {
    if (row.status === 'fulfilled') {
      if (shouldIncludeFinishedOverviewRow(row.value)) {
        ferdig.push(row.value);
      }
    } else {
      partialErrors.push('Kunne ikke laste én ferdig oppgave');
    }
  }

  const forslag: LocalAiSuggestionRow[] = forslagTasks.map((t) => ({
    taskId: t.id,
    title: t.title,
    description: t.description ?? '',
  }));

  return { ok: true, ferdig, forslag, partialErrors };
}