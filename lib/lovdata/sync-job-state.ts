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

const LOCK_STALE_MS = 4 * 3_600_000;

let memoryRunning = false;
let memoryStartedAt: string | null = null;

function isTableMissingError(code: string | undefined): boolean {
  return code === '42P01' || code === 'PGRST205';
}

async function clearStaleRunningLock(): Promise<void> {
  const supabase = getServiceSupabase();
  const cutoff = new Date(Date.now() - LOCK_STALE_MS).toISOString();
  await supabase
    .from('lovdata_sync_job')
    .update({
      status: 'failed',
      finished_at: new Date().toISOString(),
      error: 'Synk hang og ble avbrutt etter utløpt lås',
    })
    .eq('id', 1)
    .eq('status', 'running')
    .lt('started_at', cutoff);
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
      progress: {},
      result: null,
    };
  }
  if (!data) {
    return {
      status: memoryRunning ? 'running' : 'idle',
      startedAt: memoryStartedAt,
      finishedAt: null,
      error: null,
      progress: {},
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
      progress: { phase: 'starter' },
      result: null,
    })
    .eq('id', 1)
    .neq('status', 'running')
    .select('id')
    .maybeSingle();

  if (error && isTableMissingError(error.code)) {
    if (memoryRunning) {
      if (memoryStartedAt && Date.now() - Date.parse(memoryStartedAt) > LOCK_STALE_MS) {
        memoryRunning = false;
        memoryStartedAt = null;
      } else {
        return false;
      }
    }
    memoryRunning = true;
    memoryStartedAt = now;
    return true;
  }
  if (error) return false;
  if (data) {
    memoryRunning = true;
    memoryStartedAt = now;
    return true;
  }
  return false;
}

export async function patchLovdataSyncJob(patch: {
  progress?: Record<string, unknown>;
}): Promise<void> {
  const supabase = getServiceSupabase();
  const { error } = await supabase
    .from('lovdata_sync_job')
    .update({ progress: patch.progress ?? {} })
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