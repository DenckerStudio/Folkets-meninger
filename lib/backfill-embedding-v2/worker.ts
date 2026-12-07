import { hostname } from 'node:os';
import { randomBytes } from 'node:crypto';
import type { BackfillSupabase } from './supabase-client';
import {
  LatencyBackoff,
  effectiveMaxBatchesPerMinute,
  shouldSleepForBatchRate,
} from './busy-pause';
import type { ResolvedEndpoint } from './endpoints';
import { EndpointHealth } from './endpoint-health';
import { buildSaveRows, type EmbedRow } from './embed-batch';
import { fetchEmbedBatchForEndpoint } from './embed-provider';
import { selectClaimLane } from './lane-routing';
import { resolveEmbeddingV2ModelTag } from './provider';
import type { SharedDbPressure } from './shared-pressure';
import { maxBatchesPerMinuteForSchedule, scheduleModeAt } from './schedule';
import type { ScheduleWindow } from './schedule';
import { checkEmbedUrlsAtStartup } from './urls';
import { safeErrorMessage, collectEndpointSecrets } from './secrets';
import { idleWait } from './idle-wait';
import type { BackgroundEmptyQueueLog } from './background-empty-queue-log';
import { resolveBatchGuardsFromEnv } from './batch-guards-env';
import { runBatchWithGuards } from './batch-runner';
import type { WorkerWatchdogHandle } from './progress-watchdog';

export type ClaimedChunk = {
  id: string;
  content: string;
  chunk_index: number;
  issue_id: string | null;
};

export type WorkerDeps = {
  supabase: BackfillSupabase;
  endpoint: ResolvedEndpoint;
  workerId: string;
  leaseSeconds: number;
  dryRun: boolean;
  maxBatches: number | null;
  shared: SharedDbPressure;
  health: EndpointHealth;
  scheduleWindows: ScheduleWindow[];
  scheduleTimeZone: string;
  maxBatchesPerMin: number;
  fullMaxBatchesPerMin: number;
  fastLaneMinBatchesPerMin: number;
  busyLatencyMs: number;
  busyPauseFlag: boolean | undefined;
  embedQueryUrl?: string;
  probeBeforeBatch: boolean;
  secrets: string[];
  sleep: (ms: number) => Promise<void>;
  log: (line: string) => void;
  embedHttpTimeoutMs: number;
  onProgress?: () => void;
  onBackgroundBatchSaved?: () => void;
  onFastLaneBatchSaved?: () => void;
  onBackgroundClaimAttempt?: () => void;
  onBackgroundBatchStarted?: () => void;
  onBackgroundBatchAborted?: () => void;
  onBackgroundPending?: (pending: boolean) => void;
  pauseWatchdog?: () => void;
  resumeWatchdog?: () => void;
  /** Full stall-handle (markBatchStarted) — valgfritt til script deployer det. */
  workerWatchdog?: WorkerWatchdogHandle;
  backgroundEmptyQueueLog?: BackgroundEmptyQueueLog;
  batchHeartbeatMs?: number;
  batchDeadlineMs?: number;
  batchMaxAttempts?: number;
};

export function buildWorkerId(endpointName: string): string {
  const override = process.env.EMBED_BACKFILL_WORKER_ID?.trim();
  if (override) {
    return override.includes('@') ? override : `${endpointName}@${override}`;
  }
  const host = hostname().replace(/\s+/g, '-');
  const suffix = `${host}@${process.pid}.${randomBytes(4).toString('hex')}`;
  return `${endpointName}@${suffix}`;
}

export async function runEndpointWorkerLoop(
  deps: WorkerDeps,
  shouldStop: () => boolean,
): Promise<void> {
  const urlCheck = checkEmbedUrlsAtStartup(
    deps.endpoint.url,
    deps.embedQueryUrl,
    deps.busyPauseFlag,
  );
  const busyPauseEnabled = urlCheck.busyPauseDefault;
  const latency = new LatencyBackoff(deps.busyLatencyMs);
  let batchesThisMinute = 0;
  let minuteStarted = Date.now();
  let completedBatches = 0;
  const envGuards = resolveBatchGuardsFromEnv();
  const batchHeartbeatMs = deps.batchHeartbeatMs ?? envGuards.batchHeartbeatMs;
  const batchDeadlineMs = deps.batchDeadlineMs ?? envGuards.batchDeadlineMs;
  const batchMaxAttempts = deps.batchMaxAttempts ?? envGuards.batchMaxAttempts;

  const markBatchStarted = (): void => {
    deps.workerWatchdog?.markBatchStarted();
  };

  const markBatchAborted = (laneForBackground?: 'fast' | 'background'): void => {
    deps.workerWatchdog?.markBatchAborted();
    if (laneForBackground === 'background') {
      deps.onBackgroundBatchAborted?.();
    }
  };

  const markBatchCompleted = (): void => {
    deps.onProgress?.();
    deps.workerWatchdog?.markBatchCompleted();
  };

  const idleHooks = {
    pause: deps.pauseWatchdog,
    resume: deps.resumeWatchdog,
  };
  const idle = (ms: number) => idleWait(deps.sleep, ms, idleHooks);

  while (!shouldStop()) {
    if (deps.maxBatches !== null && completedBatches >= deps.maxBatches) {
      break;
    }
    if (!deps.health.preflightOk) {
      await idle(2000);
      continue;
    }

    if (deps.shared.isPaused()) {
      await idle(1000);
      continue;
    }

    if (deps.health.isBackingOff()) {
      await idle(Math.min(deps.health.backoffRemainingMs(), 5000));
      continue;
    }

    const now = Date.now();
    if (now - minuteStarted >= 60_000) {
      batchesThisMinute = 0;
      minuteStarted = now;
    }

    const scheduleMode = scheduleModeAt(
      deps.scheduleWindows,
      new Date(),
      deps.scheduleTimeZone,
    );
    const scheduleCap = maxBatchesPerMinuteForSchedule(
      scheduleMode,
      deps.maxBatchesPerMin,
      deps.fullMaxBatchesPerMin,
    );

    const lane = selectClaimLane(deps.endpoint, deps.shared.tier0Pending);
    if (!lane) {
      await idle(deps.shared.tier0Pending ? 60_000 : 5000);
      continue;
    }

    const cap = effectiveMaxBatchesPerMinute({
      tier0Pending: deps.shared.tier0Pending,
      lane,
      scheduleMode,
      busyPauseEnabled,
      latencyPaused: latency.isPaused(),
      maxBatchesPerMin: scheduleCap,
      fastLaneMinBatchesPerMin: deps.fastLaneMinBatchesPerMin,
    });

    if (shouldSleepForBatchRate(batchesThisMinute, cap)) {
      await idle(1000);
      continue;
    }

    if (lane === 'background') {
      deps.onBackgroundClaimAttempt?.();
    }

    const { data: claimed, error: claimError } = await deps.supabase.rpc(
      'n8n_claim_chunks_missing_v2',
      {
        p_lane: lane,
        p_limit: deps.endpoint.batch,
        p_worker: deps.workerId,
        p_lease_s: deps.leaseSeconds,
      },
    );

    if (claimError) {
      deps.health.recordFailure();
      deps.log(
        `[${deps.endpoint.name}] claim feilet: ${safeErrorMessage(claimError, deps.secrets)}`,
      );
      await idle(2000);
      continue;
    }

    const rows = (claimed ?? []) as ClaimedChunk[];
    if (lane === 'background') {
      deps.onBackgroundPending?.(rows.length > 0);
    }
    if (rows.length === 0) {
      if (lane === 'background') {
        deps.backgroundEmptyQueueLog?.maybeLogEmptyBackgroundQueue();
      }
      await idle(deps.shared.tier0Pending && lane === 'fast' ? 60_000 : 5000);
      continue;
    }

    const embedRows: EmbedRow[] = rows.map((r) => ({ id: r.id, content: r.content }));

    if (deps.dryRun) {
      deps.log(`[${deps.endpoint.name}] dry-run: ${embedRows.length} chunks (${lane})`);
      await releaseWorkerClaims(deps.supabase, deps.workerId);
      batchesThisMinute += 1;
      completedBatches += 1;
      markBatchCompleted();
      continue;
    }

    const probe =
      deps.probeBeforeBatch || (busyPauseEnabled && urlCheck.chatInstance) ? '·' : null;

    const batchNo = completedBatches + 1;
    if (lane === 'background') {
      deps.onBackgroundBatchStarted?.();
    }
    markBatchStarted();

    try {
      await runBatchWithGuards(
        {
          deadlineMs: batchDeadlineMs,
          heartbeatMs: batchHeartbeatMs,
          maxAttempts: batchMaxAttempts,
          log: deps.log,
          heartbeatCtx: {
            endpoint: deps.endpoint.name,
            lane,
            batchNo,
            processedTotal: completedBatches,
          },
        },
        async () => {
          const { vectors, latencyMs, reportedModel } = await fetchEmbedBatchForEndpoint(
            deps.endpoint,
            embedRows,
            {
              probeText: probe,
              httpTimeoutMs: deps.embedHttpTimeoutMs,
            },
          );
          latency.record(latencyMs);

          const modelTag = resolveEmbeddingV2ModelTag({
            provider: deps.endpoint.provider,
            cliModelTag: deps.endpoint.modelTag,
            apiReportedModel: reportedModel,
          });

          const savePayload = buildSaveRows(embedRows, vectors);
          const { data: saveResult, error: saveError } = await deps.supabase.rpc(
            'save_embeddings_v2',
            {
              p_rows: savePayload,
              p_model: modelTag,
              p_force: false,
              p_worker: deps.workerId,
              p_lease_s: deps.leaseSeconds,
            },
          );

          if (saveError) {
            throw saveError;
          }

          deps.health.recordSuccess();
          batchesThisMinute += 1;
          completedBatches += 1;
          const savedCount = saveResult?.saved ?? 0;
          if (typeof savedCount === 'number' && savedCount > 0) {
            markBatchCompleted();
            if (lane === 'background') {
              deps.backgroundEmptyQueueLog?.resetThrottle();
              deps.onBackgroundBatchSaved?.();
            } else if (lane === 'fast') {
              deps.onFastLaneBatchSaved?.();
            }
          } else {
            markBatchAborted(lane);
          }
          deps.log(
            JSON.stringify({
              endpoint: deps.endpoint.name,
              lane,
              saved: saveResult?.saved ?? null,
              skipped: saveResult?.skipped ?? null,
              latencyMs,
              modelTag,
            }),
          );
        },
      );
    } catch (err) {
      markBatchAborted(lane);
      deps.health.recordFailure();
      deps.log(
        `[${deps.endpoint.name}] batch feilet: ${safeErrorMessage(err, deps.secrets)}`,
      );
      await idle(2000);
    }
  }
}

export async function releaseWorkerClaims(
  supabase: BackfillSupabase,
  workerId: string,
): Promise<void> {
  await supabase.rpc('n8n_release_embedding_v2_claims', { p_worker: workerId });
}

export function endpointSecrets(endpoints: ResolvedEndpoint[]): string[] {
  return collectEndpointSecrets(endpoints);
}
