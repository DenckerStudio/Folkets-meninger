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

let memoryRunning = false;

export async function readLovdataSyncJob(): Promise<LovdataSyncJobSnapshot> {
  const supabase = getServiceSupabase();
  const { data } = await supabase.from('lovdata_sync_job').select('*').eq('id', 1).maybeSingle();
  if (!data) {
    return {
      status: memoryRunning ? 'running' : 'idle',
      startedAt: null,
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

  if (error && error.code === '42P01') {
    if (memoryRunning) return false;
    memoryRunning = true;
    return true;
  }
  if (data) {
    memoryRunning = true;
    return true;
  }
  return false;
}

export async function patchLovdataSyncJob(patch: {
  progress?: Record<string, unknown>;
}): Promise<void> {
  const supabase = getServiceSupabase();
  await supabase
    .from('lovdata_sync_job')
    .update({ progress: patch.progress ?? {} })
    .eq('id', 1);
}

export async function finishLovdataSyncJob(input: {
  status: 'done' | 'failed';
  error?: string | null;
  result?: Record<string, unknown> | null;
}): Promise<void> {
  memoryRunning = false;
  const supabase = getServiceSupabase();
  await supabase
    .from('lovdata_sync_job')
    .update({
      status: input.status,
      finished_at: new Date().toISOString(),
      error: input.error ?? null,
      result: input.result ?? null,
    })
    .eq('id', 1);
}

export function isLovdataSyncMemoryRunning(): boolean {
  return memoryRunning;
}