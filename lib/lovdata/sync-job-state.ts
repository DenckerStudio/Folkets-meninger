import { getServiceSupabase } from '@/lib/supabase';

export type LovdataSyncJobStatus = 'idle' | 'running' | 'done' | 'failed';

export type LovdataSyncJobSnapshot = {
  status: LovdataSyncJobStatus;
  startedAt: string | null;
  finishedAt: string | null;
  error: string | null;
  progress: Record<string, unknown>;
  result: Record<string, unknown> | null;
};

const LOCK_START_STALE_MS = 4 * 3_600_000;
const HEARTBEAT_STALE_MS = 20 * 60_000;

let memoryRunning = false;
let memoryStartedAt: string | null = null;
let memoryHeartbeatAt: string | null = null;

function isTableMissingError(code: string | undefined): boolean {
  return code === '42P01' || code === 'PGRST205';
}

function parseHeartbeat(progress: Record<string, unknown> | null | undefined): number | null {
  const raw = progress?.last_heartbeat_at;
  if (typeof raw !== 'string') return null;
  const t = Date.parse(raw);
  return Number.isNaN(t) ? null : t;
}

async function clearStaleRunningLock(): Promise<void> {
  const supabase = getServiceSupabase();
  const startCutoff = new Date(Date.now() - LOCK_START_STALE_MS).toISOString();
  const heartbeatCutoff = Date.now() - HEARTBEAT_STALE_MS;

  const { data: row } = await supabase.from('lovdata_sync_job').select('status, started_at, progress').eq('id', 1).maybeSingle();
  if (row?.status === 'running') {
    const hb = parseHeartbeat(row.progress as Record<string, unknown>);
    const started = row.started_at ? Date.parse(row.started_at) : null;
    const staleByHeartbeat = hb !== null && hb < heartbeatCutoff;
    const staleByStart = started !== null && !Number.isNaN(started) && started < Date.parse(startCutoff);
    if (staleByHeartbeat || staleByStart) {
      await supabase
        .from('lovdata_sync_job')
        .update({
          status: 'failed',
          finished_at: new Date().toISOString(),
          error: 'Synk hang og ble avbrutt etter utløpt lås',
        })
        .eq('id', 1)
        .eq('status', 'running');
    }
  }

  if (memoryRunning && memoryHeartbeatAt) {
    if (Date.parse(memoryHeartbeatAt) < heartbeatCutoff) {
      memoryRunning = false;
      memoryStartedAt = null;
      memoryHeartbeatAt = null;
    }
  }
}

export async function readLovdataSyncJob(): Promise<LovdataSyncJobSnapshot> {
  const supabase = getServiceSupabase();
  const { data, error } = await supabase.from('lovdata_sync_job').select('*').eq('id', 1).maybeSingle();
  if (error && isTableMissingError(error.code)) {
    return {
      status: memoryRunning ? 'running' : 'idle',
      startedAt: memoryStartedAt,
      finishedAt: null,
      error: null,
      progress: { last_heartbeat_at: memoryHeartbeatAt },
      result: null,
    };
  }
  if (!data) {
    return {
      status: memoryRunning ? 'running' : 'idle',
      startedAt: memoryStartedAt,
      finishedAt: null,
      error: null,
      progress: { last_heartbeat_at: memoryHeartbeatAt },
      result: null,
    };
  }
  return {
    status: (data.status as LovdataSyncJobStatus) ?? 'idle',
    startedAt: data.started_at ?? null,
    finishedAt: data.finished_at ?? null,
    error: data.error ?? null,
    progress: (data.progress as Record<string, unknown>) ?? {},
    result: (data.result as Record<string, unknown> | null) ?? null,
  };
}

export async function tryAcquireLovdataSyncLock(): Promise<boolean> {
  await clearStaleRunningLock();
  const supabase = getServiceSupabase();
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('lovdata_sync_job')
    .update({
      status: 'running',
      started_at: now,
      finished_at: null,
      error: null,
      progress: { phase: 'starter', last_heartbeat_at: now },
      result: null,
    })
    .eq('id', 1)
    .neq('status', 'running')
    .select('id')
    .maybeSingle();

  if (error && isTableMissingError(error.code)) {
    if (memoryRunning) {
      if (memoryHeartbeatAt && Date.parse(memoryHeartbeatAt) < Date.now() - HEARTBEAT_STALE_MS) {
        memoryRunning = false;
        memoryStartedAt = null;
        memoryHeartbeatAt = null;
      } else {
        return false;
      }
    }
    memoryRunning = true;
    memoryStartedAt = now;
    memoryHeartbeatAt = now;
    return true;
  }
  if (error) return false;
  if (data) {
    memoryRunning = true;
    memoryStartedAt = now;
    memoryHeartbeatAt = now;
    return true;
  }
  return false;
}

export async function patchLovdataSyncJob(patch: {
  progress?: Record<string, unknown>;
}): Promise<void> {
  const supabase = getServiceSupabase();
  const now = new Date().toISOString();
  memoryHeartbeatAt = now;
  const progress = {
    ...(patch.progress ?? {}),
    last_heartbeat_at: now,
  };
  const { error } = await supabase
    .from('lovdata_sync_job')
    .update({ progress })
    .eq('id', 1);
  if (error && isTableMissingError(error.code)) return;
}

export async function finishLovdataSyncJob(input: {
  status: 'done' | 'failed';
  error?: string | null;
  result?: Record<string, unknown> | null;
}): Promise<void> {
  memoryRunning = false;
  memoryStartedAt = null;
  memoryHeartbeatAt = null;
  const supabase = getServiceSupabase();
  const { error } = await supabase
    .from('lovdata_sync_job')
    .update({
      status: input.status,
      finished_at: new Date().toISOString(),
      error: input.error ?? null,
      result: input.result ?? null,
    })
    .eq('id', 1);
  if (error && isTableMissingError(error.code)) return;
}

export function isLovdataSyncMemoryRunning(): boolean {
  return memoryRunning;
}